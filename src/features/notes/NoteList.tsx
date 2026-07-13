import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { Note } from '@/db/types';
import { colors, radii, sizes, spacing } from '@/theme';
import { NoteListItem } from './NoteListItem';

type NoteListProps = {
  bottomInset?: number;
  notes: Note[];
  isLoading: boolean;
  error: string | null;
  onOpenNote: (noteId: number) => void;
  onRetry: () => void;
};

export function NoteList({
  bottomInset = 0,
  notes,
  isLoading,
  error,
  onOpenNote,
  onRetry,
}: NoteListProps) {
  const bottomClearance =
    bottomInset + sizes.floatingActionButton + spacing.lg * 2;

  if (error && notes.length === 0) {
    return (
      <View style={[styles.status, { paddingBottom: bottomClearance }]}>
        <Text style={styles.error}>{error}</Text>
        <Pressable
          accessibilityLabel="重新加载笔记"
          accessibilityRole="button"
          onPress={onRetry}
          style={({ pressed }) => [
            styles.retryButton,
            pressed && styles.pressed,
          ]}>
          <Text style={styles.retryButtonText}>重试</Text>
        </Pressable>
      </View>
    );
  }

  if (isLoading && notes.length === 0) {
    return (
      <View style={[styles.status, { paddingBottom: bottomClearance }]}>
        <ActivityIndicator color={colors.accent} size="small" />
        <Text style={styles.statusText}>正在加载笔记...</Text>
      </View>
    );
  }

  if (notes.length === 0) {
    return (
      <View style={[styles.emptyState, { paddingBottom: bottomClearance }]}>
        <Text style={styles.emptyTitle}>还没有笔记</Text>
        <Text style={styles.emptyDescription}>
          点右下角的加号，记下第一条内容。
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.listContainer}>
      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{error}</Text>
          <Pressable
            accessibilityLabel="重新加载笔记"
            accessibilityRole="button"
            onPress={onRetry}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.pressed,
            ]}>
            <Text style={styles.retryButtonText}>重试</Text>
          </Pressable>
        </View>
      ) : null}
      <FlatList
        contentContainerStyle={[
          styles.list,
          { paddingBottom: bottomClearance },
        ]}
        data={notes}
        keyExtractor={(note) => String(note.id)}
        renderItem={({ item }) => (
          <NoteListItem note={item} onPress={onOpenNote} />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  listContainer: {
    flex: 1,
  },
  list: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  status: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  statusText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  error: {
    color: colors.danger,
    fontSize: 14,
    textAlign: 'center',
  },
  errorBanner: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  errorBannerText: {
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
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  emptyDescription: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.74,
  },
});
