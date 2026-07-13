import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Note } from '@/db/types';
import { colors, radii, spacing } from '@/theme';

type NoteListItemProps = {
  note: Note;
  onPress: (noteId: number) => void;
};

function getNoteTitle(note: Note) {
  return note.title.trim() || '无标题笔记';
}

function getNoteSummary(note: Note) {
  return note.content.trim().replace(/\s+/g, ' ') || '暂无正文';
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

export function NoteListItem({ note, onPress }: NoteListItemProps) {
  const title = getNoteTitle(note);

  return (
    <Pressable
      accessibilityLabel={`打开笔记 ${title}`}
      accessibilityRole="button"
      onPress={() => onPress(note.id)}
      style={({ pressed }) => [
        styles.container,
        pressed && styles.pressed,
      ]}>
      <View style={styles.textBlock}>
        <Text
          ellipsizeMode="tail"
          numberOfLines={1}
          style={styles.title}
          testID="note-list-item-title">
          {title}
        </Text>
        <Text
          ellipsizeMode="tail"
          numberOfLines={2}
          style={styles.summary}>
          {getNoteSummary(note)}
        </Text>
      </View>
      <Text ellipsizeMode="tail" numberOfLines={1} style={styles.time}>
        修改于 {formatNoteTime(note.updatedAt)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    minWidth: 0,
    minHeight: 94,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.74,
  },
  textBlock: {
    minWidth: 0,
    width: '100%',
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  summary: {
    minHeight: 38,
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 19,
  },
  time: {
    marginTop: spacing.sm,
    color: colors.textFaint,
    fontSize: 12,
  },
});
