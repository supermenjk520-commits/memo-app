import { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Category } from '@/db/types';
import { colors, radii, sizes, spacing } from '@/theme';

type CategoryManagerProps = {
  categories: Category[];
  visible: boolean;
  onClose: () => void;
  onCreate: (name: string) => Promise<void>;
  onRename: (id: number, name: string) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
};

const knownCategoryErrorMessages = new Set([
  '分类名称不能为空',
  '分类名称不能超过20个字符',
  '分类名称不能重复',
  '分类不存在',
  '未分类不能改名或删除',
]);

function getCategoryErrorMessage(error: unknown) {
  if (
    error instanceof Error &&
    knownCategoryErrorMessages.has(error.message)
  ) {
    return error.message;
  }
  return '分类操作失败，请重试。';
}

export function CategoryManager({
  categories,
  visible,
  onClose,
  onCreate,
  onRename,
  onDelete,
}: CategoryManagerProps) {
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const handleClose = () => {
    if (submittingRef.current) {
      return;
    }
    setNewCategoryName('');
    setEditingCategoryId(null);
    setEditingName('');
    setErrorMessage(null);
    onClose();
  };

  const runOperation = async (
    operation: () => Promise<void>,
    onSuccess: () => void,
  ) => {
    if (submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await operation();
      onSuccess();
    } catch (error) {
      setErrorMessage(getCategoryErrorMessage(error));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const startEditing = (category: Category) => {
    if (category.isSystem || submittingRef.current) {
      return;
    }
    setErrorMessage(null);
    setEditingCategoryId(category.id);
    setEditingName(category.name);
  };

  const cancelEditing = () => {
    if (submittingRef.current) {
      return;
    }
    setErrorMessage(null);
    setEditingCategoryId(null);
    setEditingName('');
  };

  const requestDelete = (category: Category) => {
    if (category.isSystem || submittingRef.current) {
      return;
    }

    Alert.alert(
      '删除分类',
      '删除分类会同步删除其中的笔记，此操作无法撤销。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => {
            void runOperation(
              () => onDelete(category.id),
              () => {
                if (editingCategoryId === category.id) {
                  setEditingCategoryId(null);
                  setEditingName('');
                }
              },
            );
          },
        },
      ],
    );
  };

  return (
    <Modal
      animationType="fade"
      onRequestClose={handleClose}
      transparent
      visible={visible}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
        testID="category-manager-keyboard-avoiding">
        <SafeAreaView
          accessibilityLabel="分类管理窗口"
          accessibilityViewIsModal
          edges={['bottom']}
          style={styles.panel}>
          <View style={styles.header}>
            <Text style={styles.title}>分类管理</Text>
            <Pressable
              accessibilityLabel="关闭分类管理"
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={handleClose}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.buttonPressed,
                isSubmitting && styles.buttonDisabled,
              ]}>
              <Text style={styles.closeButtonText}>关闭</Text>
            </Pressable>
          </View>

          <View style={styles.createRow}>
            <TextInput
              accessibilityLabel="新分类名称"
              editable={!isSubmitting}
              onChangeText={setNewCategoryName}
              onSubmitEditing={() =>
                void runOperation(
                  () => onCreate(newCategoryName),
                  () => setNewCategoryName(''),
                )
              }
              placeholder="输入分类名称（最多20字）"
              placeholderTextColor={colors.textFaint}
              returnKeyType="done"
              style={styles.input}
              value={newCategoryName}
            />
            <Pressable
              accessibilityLabel="新增分类"
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={() =>
                void runOperation(
                  () => onCreate(newCategoryName),
                  () => setNewCategoryName(''),
                )
              }
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.buttonPressed,
                isSubmitting && styles.buttonDisabled,
              ]}>
              <Text style={styles.primaryButtonText}>
                {isSubmitting ? '处理中' : '新增'}
              </Text>
            </Pressable>
          </View>

          {errorMessage ? (
            <Text accessibilityLiveRegion="polite" style={styles.errorText}>
              {errorMessage}
            </Text>
          ) : null}

          <ScrollView
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled">
            {categories.map((category) => {
              const isEditing = editingCategoryId === category.id;
              return (
                <View key={category.id} style={styles.row}>
                  {isEditing ? (
                    <View style={styles.editRow}>
                      <TextInput
                        accessibilityLabel={`编辑分类名称 ${category.name}`}
                        editable={!isSubmitting}
                        onChangeText={setEditingName}
                        placeholder="输入分类名称"
                        placeholderTextColor={colors.textFaint}
                        returnKeyType="done"
                        style={[styles.input, styles.editInput]}
                        value={editingName}
                      />
                      <Pressable
                        accessibilityLabel="保存分类名称"
                        accessibilityRole="button"
                        disabled={isSubmitting}
                        onPress={() =>
                          void runOperation(
                            () => onRename(category.id, editingName),
                            () => {
                              setEditingCategoryId(null);
                              setEditingName('');
                            },
                          )
                        }
                        style={({ pressed }) => [
                          styles.smallPrimaryButton,
                          pressed && styles.buttonPressed,
                          isSubmitting && styles.buttonDisabled,
                        ]}>
                        <Text style={styles.smallPrimaryButtonText}>保存</Text>
                      </Pressable>
                      <Pressable
                        accessibilityLabel="取消改名"
                        accessibilityRole="button"
                        disabled={isSubmitting}
                        onPress={cancelEditing}
                        style={({ pressed }) => [
                          styles.smallButton,
                          pressed && styles.buttonPressed,
                          isSubmitting && styles.buttonDisabled,
                        ]}>
                        <Text style={styles.smallButtonText}>取消</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <>
                      <View style={styles.nameBlock}>
                        <Text numberOfLines={1} style={styles.categoryName}>
                          {category.name}
                        </Text>
                        {category.isSystem ? (
                          <Text style={styles.systemLabel}>系统分类</Text>
                        ) : null}
                      </View>
                      {!category.isSystem ? (
                        <View style={styles.actions}>
                          <Pressable
                            accessibilityLabel={`改名 ${category.name}`}
                            accessibilityRole="button"
                            disabled={isSubmitting}
                            onPress={() => startEditing(category)}
                            style={({ pressed }) => [
                              styles.smallButton,
                              pressed && styles.buttonPressed,
                              isSubmitting && styles.buttonDisabled,
                            ]}>
                            <Text style={styles.smallButtonText}>改名</Text>
                          </Pressable>
                          <Pressable
                            accessibilityLabel={`删除 ${category.name}`}
                            accessibilityRole="button"
                            disabled={isSubmitting}
                            onPress={() => requestDelete(category)}
                            style={({ pressed }) => [
                              styles.smallButton,
                              pressed && styles.buttonPressed,
                              isSubmitting && styles.buttonDisabled,
                            ]}>
                            <Text style={styles.deleteButtonText}>删除</Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </>
                  )}
                </View>
              );
            })}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(29, 36, 32, 0.36)',
  },
  panel: {
    maxHeight: '82%',
    padding: spacing.lg,
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.md,
    borderTopRightRadius: radii.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  closeButton: {
    minHeight: sizes.touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
  },
  closeButtonText: {
    color: colors.accent,
    fontWeight: '700',
  },
  createRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: sizes.touchTarget,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 14,
  },
  primaryButton: {
    minWidth: 68,
    minHeight: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
  },
  primaryButtonText: {
    color: colors.onAccent,
    fontWeight: '700',
  },
  errorText: {
    marginTop: spacing.sm,
    color: colors.danger,
    fontSize: 13,
    lineHeight: 19,
  },
  list: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  nameBlock: {
    flex: 1,
    minWidth: 0,
  },
  categoryName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  systemLabel: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginLeft: spacing.sm,
  },
  smallButton: {
    minWidth: 48,
    minHeight: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
  },
  smallButtonText: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  deleteButtonText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  editRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  editInput: {
    minHeight: sizes.touchTarget,
  },
  smallPrimaryButton: {
    minWidth: 48,
    minHeight: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.accent,
  },
  smallPrimaryButtonText: {
    color: colors.onAccent,
    fontSize: 13,
    fontWeight: '700',
  },
  buttonPressed: {
    opacity: 0.74,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
});
