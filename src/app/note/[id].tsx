import { useLocalSearchParams } from 'expo-router';

import {
  NoteEditor,
  type NoteEditorMode,
} from '@/features/notes/NoteEditor';

function getSingleParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parsePositiveInteger(value: string | undefined) {
  if (!value || !/^[1-9]\d*$/.test(value)) {
    return null;
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export default function NoteEditorScreen() {
  const params = useLocalSearchParams<{
    id?: string | string[];
    categoryId?: string | string[];
  }>();
  const id = getSingleParam(params.id);
  const categoryId = parsePositiveInteger(getSingleParam(params.categoryId));
  let mode: NoteEditorMode;

  if (id === 'new') {
    mode = { type: 'new', categoryId };
  } else {
    const noteId = parsePositiveInteger(id);
    mode = noteId
      ? { type: 'existing', noteId }
      : { type: 'invalid' };
  }

  return (
    <NoteEditor
      key={`${mode.type}:${id ?? ''}:${categoryId ?? ''}`}
      mode={mode}
    />
  );
}
