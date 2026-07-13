import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { CategoryManager } from '@/features/categories/CategoryManager';
import { CategoryTabs } from '@/features/categories/CategoryTabs';
import { useCategories } from '@/features/categories/useCategories';
import { NoteList } from '@/features/notes/NoteList';
import { useNotes } from '@/features/notes/useNotes';
import { colors, radii, sizes, spacing } from '@/theme';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [isManagingCategories, setIsManagingCategories] = useState(false);
  const {
    categories,
    createCategory,
    deleteCategory,
    isLoading,
    loadError,
    renameCategory,
    refreshCategories,
    selectCategory,
    selectedCategoryId,
  } = useCategories();
  const {
    isLoading: areNotesLoading,
    loadError: noteLoadError,
    notes,
    refreshNotes,
  } = useNotes(selectedCategoryId);
  const lastFocusedCategoryIdRef = useRef<
    number | null | undefined
  >(undefined);

  useFocusEffect(
    useCallback(() => {
      if (lastFocusedCategoryIdRef.current !== selectedCategoryId) {
        lastFocusedCategoryIdRef.current = selectedCategoryId;
        return;
      }
      void refreshNotes().catch(() => undefined);
    }, [refreshNotes, selectedCategoryId]),
  );

  const openNote = (noteId: number) => {
    router.push({
      pathname: '/note/[id]',
      params: { id: String(noteId) },
    });
  };

  const createNote = () => {
    if (selectedCategoryId === null) {
      return;
    }
    router.push({
      pathname: '/note/[id]',
      params: { categoryId: String(selectedCategoryId), id: 'new' },
    });
  };

  return (
    <SafeAreaView
      edges={['top', 'right', 'left']}
      style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text ellipsizeMode="tail" numberOfLines={1} style={styles.eyebrow}>
            离线保存
          </Text>
          <Text ellipsizeMode="tail" numberOfLines={1} style={styles.title}>
            备忘录
          </Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            accessibilityLabel="打开小游戏"
            accessibilityRole="button"
            onPress={() => router.push('/snake')}
            style={styles.headerButton}>
            <Text style={styles.headerButtonText}>小游戏</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="分类管理"
            accessibilityRole="button"
            onPress={() => setIsManagingCategories(true)}
            style={styles.headerButton}>
            <Text style={styles.headerButtonText}>分类管理</Text>
          </Pressable>
        </View>
      </View>

      {loadError ? (
        <View style={styles.categoryStatus}>
          <Text style={styles.categoryError}>{loadError}</Text>
          <Pressable
            accessibilityLabel="重新加载分类"
            accessibilityRole="button"
            onPress={() => void refreshCategories().catch(() => undefined)}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.buttonPressed,
            ]}>
            <Text style={styles.retryButtonText}>重试</Text>
          </Pressable>
        </View>
      ) : isLoading && categories.length === 0 ? (
        <View style={styles.categoryStatus}>
          <ActivityIndicator color={colors.accent} size="small" />
          <Text style={styles.categoryLoadingText}>正在加载分类...</Text>
        </View>
      ) : (
        <CategoryTabs
          categories={categories}
          onSelect={selectCategory}
          selectedCategoryId={selectedCategoryId}
        />
      )}

      <NoteList
        bottomInset={insets.bottom}
        error={noteLoadError}
        isLoading={areNotesLoading}
        notes={notes}
        onOpenNote={openNote}
        onRetry={() => void refreshNotes().catch(() => undefined)}
      />

      <Pressable
        accessibilityLabel="新建笔记"
        accessibilityRole="button"
        accessibilityState={{ disabled: selectedCategoryId === null }}
        disabled={selectedCategoryId === null}
        onPress={createNote}
        style={({ pressed }) => [
          styles.createButton,
          { bottom: insets.bottom + spacing.lg },
          pressed && styles.buttonPressed,
          selectedCategoryId === null && styles.buttonDisabled,
        ]}>
        <Text style={styles.createButtonText}>+</Text>
      </Pressable>

      <CategoryManager
        categories={categories}
        onClose={() => setIsManagingCategories(false)}
        onCreate={createCategory}
        onDelete={deleteCategory}
        onRename={renameCategory}
        visible={isManagingCategories}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    minHeight: 92,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
    marginRight: spacing.md,
  },
  eyebrow: {
    color: colors.textMuted,
    fontSize: 13,
  },
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '700',
  },
  headerActions: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerButton: {
    minHeight: sizes.touchTarget,
    flexShrink: 0,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  headerButtonText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  categoryStatus: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  categoryLoadingText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  categoryError: {
    flex: 1,
    color: colors.danger,
    fontSize: 13,
  },
  retryButton: {
    minHeight: sizes.touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
  },
  retryButtonText: {
    color: colors.accent,
    fontWeight: '700',
  },
  createButton: {
    position: 'absolute',
    right: spacing.lg,
    width: sizes.floatingActionButton,
    height: sizes.floatingActionButton,
    borderRadius: sizes.floatingActionButton / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  createButtonText: {
    color: colors.onAccent,
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '400',
  },
  buttonPressed: {
    opacity: 0.76,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
});
