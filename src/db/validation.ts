import type { Category, CategoryNameRecord, NoteContent } from './types';

export function validateCategoryName(
  input: string,
  categories: CategoryNameRecord[],
  currentCategoryId?: number,
) {
  const name = input.trim();

  if (!name) {
    throw new Error('分类名称不能为空');
  }

  if (name.length > 20) {
    throw new Error('分类名称不能超过20个字符');
  }

  const duplicated = categories.some(
    (category) => category.id !== currentCategoryId && category.name === name,
  );
  if (duplicated) {
    throw new Error('分类名称不能重复');
  }

  return name;
}

export function assertCategoryCanBeChanged(category: Category) {
  if (category.isSystem) {
    throw new Error('未分类不能改名或删除');
  }
}

export function isBlankNote(note: NoteContent) {
  return !note.title.trim() && !note.content.trim();
}
