export type Category = {
  id: number;
  name: string;
  isSystem: boolean;
  createdAt: number;
};

export type Note = {
  id: number;
  categoryId: number;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
};

export type CategoryNameRecord = Pick<Category, 'id' | 'name'>;

export type CreateNoteInput = {
  categoryId: number;
  title: string;
  content: string;
};

export type UpdateNoteInput = CreateNoteInput;

export type NoteContent = Pick<Note, 'title' | 'content'>;
