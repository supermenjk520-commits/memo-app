import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  createNote,
  deleteNote,
  getNote,
  updateNote,
} from '@/db/repository';
import type { Note } from '@/db/types';
import { useAutoSave } from '@/hooks/useAutoSave';
import { colors, radii, sizes, spacing } from '@/theme';

export type NoteEditorMode =
  | { type: 'existing'; noteId: number }
  | { type: 'new'; categoryId: number | null }
  | { type: 'invalid' };

type NoteEditorProps = {
  mode: NoteEditorMode;
};

type NoteDraft = Pick<Note, 'categoryId' | 'title' | 'content'>;

export function getNoteEditorKeyboardBehavior(platform: string) {
  if (platform === 'ios') {
    return 'padding' as const;
  }
  if (platform === 'android') {
    return 'height' as const;
  }
  return undefined;
}

function draftsAreEqual(left: NoteDraft, right: NoteDraft) {
  return (
    left.categoryId === right.categoryId &&
    left.title === right.title &&
    left.content === right.content
  );
}

function formatNoteTime(timestamp: number) {
  return new Date(timestamp).toLocaleString('zh-CN', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function getInitialErrorMessage(mode: NoteEditorMode) {
  if (mode.type === 'invalid') {
    return '笔记地址无效，请返回重试。';
  }
  if (mode.type === 'new' && mode.categoryId === null) {
    return '无法新建笔记，请返回选择分类。';
  }
  return null;
}

export function NoteEditor({ mode }: NoteEditorProps) {
  const existingNoteId =
    mode.type === 'existing' ? mode.noteId : null;
  const newCategoryId =
    mode.type === 'new' ? mode.categoryId : null;
  const [note, setNote] = useState<Note | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isLoading, setIsLoading] = useState(mode.type === 'existing');
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    getInitialErrorMessage(mode),
  );
  const isMountedRef = useRef(false);
  const latestLoadIdRef = useRef(0);
  const noteRef = useRef<Note | null>(null);
  const latestDraftRef = useRef<NoteDraft | null>(null);
  const needsRouteReplaceRef = useRef<number | null>(null);
  const deletingRef = useRef(false);
  const deletedRef = useRef(false);
  const categoryId =
    note?.categoryId ?? newCategoryId;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      latestLoadIdRef.current += 1;
    };
  }, []);

  const autoSave = useAutoSave<NoteDraft>({
    isEqual: draftsAreEqual,
    onSave: async (draft) => {
      if (deletingRef.current || deletedRef.current) {
        return { status: 'retry' };
      }

      const existingNote = noteRef.current;
      if (!draft.title.trim() && !draft.content.trim()) {
        if (isMountedRef.current) {
          setMessage(existingNote ? null : '空白笔记无需保存');
          setErrorMessage(
            existingNote
              ? '空白内容不会覆盖现有笔记，如需删除请使用删除按钮'
              : null,
          );
        }
        return { status: 'retry' };
      }

      if (isMountedRef.current) {
        setMessage(null);
        setErrorMessage(null);
      }

      let savedNote: Note | null;
      try {
        savedNote = existingNote
          ? await updateNote(existingNote.id, draft)
          : await createNote(draft);
      } catch {
        if (isMountedRef.current) {
          setErrorMessage('保存失败，请重试，当前内容不会丢失。');
        }
        return { status: 'retry' };
      }

      if (!savedNote) {
        if (isMountedRef.current) {
          if (existingNote) {
            setErrorMessage('保存失败，请重试，当前内容不会丢失。');
          } else {
            setMessage('空白笔记无需保存');
          }
        }
        return { status: 'retry' };
      }

      noteRef.current = savedNote;
      if (!existingNote) {
        needsRouteReplaceRef.current = savedNote.id;
      }
      if (isMountedRef.current) {
        setNote(savedNote);
        const savedLatestDraft =
          latestDraftRef.current &&
          draftsAreEqual(latestDraftRef.current, draft);
        if (savedLatestDraft) {
          setMessage('已保存');
        }
        if (
          savedLatestDraft &&
          needsRouteReplaceRef.current !== null
        ) {
          const savedNoteId = needsRouteReplaceRef.current;
          needsRouteReplaceRef.current = null;
          try {
            router.replace({
              pathname: '/note/[id]',
              params: { id: String(savedNoteId) },
            });
          } catch {
            if (isMountedRef.current) {
              setErrorMessage('笔记已保存，但页面跳转失败，请手动返回。');
            }
          }
        }
      }

      return {
        status: 'saved',
        value: draft,
      };
    },
  });
  const autoSaveRef = useRef(autoSave);

  useEffect(() => {
    autoSaveRef.current = autoSave;
  }, [autoSave]);

  useEffect(() => {
    const loadId = ++latestLoadIdRef.current;
    if (existingNoteId === null) {
      return;
    }

    void getNote(existingNoteId)
      .then((loadedNote) => {
        if (
          !isMountedRef.current ||
          latestLoadIdRef.current !== loadId
        ) {
          return;
        }
        if (!loadedNote) {
          setErrorMessage('笔记不存在或已被删除。');
          return;
        }
        const loadedDraft = {
          categoryId: loadedNote.categoryId,
          title: loadedNote.title,
          content: loadedNote.content,
        };
        noteRef.current = loadedNote;
        latestDraftRef.current = loadedDraft;
        autoSaveRef.current.markSaved(loadedDraft);
        setNote(loadedNote);
        setTitle(loadedNote.title);
        setContent(loadedNote.content);
      })
      .catch(() => {
        if (
          isMountedRef.current &&
          latestLoadIdRef.current === loadId
        ) {
          setErrorMessage('笔记加载失败，请返回重试。');
        }
      })
      .finally(() => {
        if (
          isMountedRef.current &&
          latestLoadIdRef.current === loadId
        ) {
          setIsLoading(false);
        }
      });
  }, [existingNoteId]);

  const isSaving = autoSave.isSaving;
  const isBusy = isSaving || isDeleting;
  const cannotSave =
    isLoading ||
    isBusy ||
    isDeleted ||
    categoryId === null ||
    mode.type === 'invalid';

  const getCurrentDraft = (): NoteDraft | null =>
    categoryId === null ? null : { categoryId, title, content };

  const save = async () => {
    const draft = getCurrentDraft();
    if (
      deletingRef.current ||
      deletedRef.current ||
      isDeleted ||
      !draft
    ) {
      return;
    }

    latestDraftRef.current = draft;
    await autoSave.saveNow(draft);
  };

  const remove = async () => {
    if (
      !note ||
      deletedRef.current ||
      isDeleted ||
      deletingRef.current ||
      autoSave.isSavingNow()
    ) {
      return;
    }

    autoSave.cancel();
    deletingRef.current = true;
    let deletionFailed = false;
    setIsDeleting(true);
    setMessage(null);
    setErrorMessage(null);
    try {
      try {
        await deleteNote(note.id);
      } catch {
        deletionFailed = true;
        if (isMountedRef.current) {
          setErrorMessage('删除失败，请重试。');
        }
        return;
      }

      if (!isMountedRef.current) {
        return;
      }
      deletedRef.current = true;
      setIsDeleted(true);
      try {
        router.replace('/');
      } catch {
        if (isMountedRef.current) {
          setErrorMessage('笔记已删除，但返回列表失败，请手动返回。');
        }
      }
    } finally {
      deletingRef.current = false;
      if (deletionFailed && latestDraftRef.current) {
        if (isMountedRef.current) {
          autoSave.schedule(latestDraftRef.current);
        } else {
          await autoSave
            .flushWithRetry(latestDraftRef.current)
            .catch(() => undefined);
        }
      }
      if (isMountedRef.current) {
        setIsDeleting(false);
      }
    }
  };

  const requestDelete = () => {
    if (!note || deletedRef.current || isDeleted || isBusy) {
      return;
    }
    Alert.alert('删除笔记', '删除后无法恢复，确定要继续吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          void remove();
        },
      },
    ]);
  };

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} size="small" />
        <Text style={styles.loadingText}>正在加载笔记...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView edges={['bottom']} style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={getNoteEditorKeyboardBehavior(Platform.OS)}
        style={styles.container}
        testID="note-editor-keyboard-avoiding">
        <View style={styles.actions}>
          {note && !isDeleted ? (
            <Pressable
              accessibilityLabel="删除笔记"
              accessibilityRole="button"
              accessibilityState={{ disabled: isBusy }}
              disabled={isBusy}
              onPress={requestDelete}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.pressed,
                isBusy && styles.disabled,
              ]}>
              <Text style={styles.deleteButtonText}>
                {isDeleting ? '删除中...' : '删除'}
              </Text>
            </Pressable>
          ) : (
            <View />
          )}
          <Pressable
            accessibilityLabel="保存笔记"
            accessibilityRole="button"
            accessibilityState={{ disabled: cannotSave }}
            disabled={cannotSave}
            onPress={() => void save()}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.pressed,
              cannotSave && styles.disabled,
            ]}>
            <Text style={styles.primaryButtonText}>
              {isSaving ? '保存中...' : '保存'}
            </Text>
          </Pressable>
        </View>

        {errorMessage ? (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {errorMessage}
          </Text>
        ) : null}
        {message ? (
          <Text accessibilityLiveRegion="polite" style={styles.message}>
            {message}
          </Text>
        ) : null}

        <TextInput
          accessibilityLabel="笔记标题"
          editable={!isDeleting && !isDeleted && categoryId !== null}
          maxLength={120}
          onChangeText={(value) => {
            setTitle(value);
            setMessage(null);
            setErrorMessage(null);
            if (categoryId !== null) {
              const draft = { categoryId, title: value, content };
              latestDraftRef.current = draft;
              autoSave.schedule(draft);
            }
          }}
          placeholder="标题"
          placeholderTextColor={colors.textFaint}
          style={styles.titleInput}
          value={title}
        />
        <TextInput
          accessibilityLabel="笔记正文"
          editable={!isDeleting && !isDeleted && categoryId !== null}
          multiline
          onChangeText={(value) => {
            setContent(value);
            setMessage(null);
            setErrorMessage(null);
            if (categoryId !== null) {
              const draft = { categoryId, title, content: value };
              latestDraftRef.current = draft;
              autoSave.schedule(draft);
            }
          }}
          placeholder="开始记录..."
          placeholderTextColor={colors.textFaint}
          scrollEnabled
          style={styles.contentInput}
          textAlignVertical="top"
          value={content}
        />

        <View style={styles.meta}>
          {note ? (
            <>
              <Text
                ellipsizeMode="tail"
                numberOfLines={1}
                style={styles.metaText}>
                创建于 {formatNoteTime(note.createdAt)}
              </Text>
              <Text
                ellipsizeMode="tail"
                numberOfLines={1}
                style={styles.metaText}>
                修改于 {formatNoteTime(note.updatedAt)}
              </Text>
            </>
          ) : (
            <Text
              ellipsizeMode="tail"
              numberOfLines={1}
              style={styles.metaText}>
              新笔记将在点击保存后写入本机
            </Text>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.background,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  loadingText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  actions: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  primaryButton: {
    minWidth: 72,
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
  secondaryButton: {
    minWidth: 72,
    minHeight: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
  },
  deleteButtonText: {
    color: colors.danger,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.74,
  },
  disabled: {
    opacity: 0.45,
  },
  error: {
    paddingTop: spacing.sm,
    color: colors.danger,
    fontSize: 13,
    lineHeight: 19,
  },
  message: {
    paddingTop: spacing.sm,
    color: colors.accent,
    fontSize: 13,
    lineHeight: 19,
  },
  titleInput: {
    minHeight: 68,
    color: colors.text,
    fontSize: 25,
    fontWeight: '700',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  contentInput: {
    flex: 1,
    minHeight: 0,
    paddingTop: spacing.lg,
    color: colors.text,
    fontSize: 17,
    lineHeight: 27,
  },
  meta: {
    minHeight: 52,
    justifyContent: 'center',
    gap: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  metaText: {
    color: colors.textMuted,
    fontSize: 12,
  },
});
