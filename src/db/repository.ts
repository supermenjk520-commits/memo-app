import { getDatabaseClient } from './database';
import type { SQLiteBindValue } from 'expo-sqlite';
import type {
  Category,
  CreateNoteInput,
  Note,
  UpdateNoteInput,
} from './types';
import {
  assertCategoryCanBeChanged,
  isBlankNote,
  validateCategoryName,
} from './validation';

export type DatabaseRunResult = {
  lastInsertRowId: number;
  changes: number;
};

export type DatabaseClient = {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params?: SQLiteBindValue[]): Promise<DatabaseRunResult>;
  getAllAsync(source: string, params?: SQLiteBindValue[]): Promise<unknown[]>;
  getFirstAsync(source: string, params?: SQLiteBindValue[]): Promise<unknown | null>;
};

type CategoryRow = {
  id: number;
  name: string;
  is_system: number;
  created_at: number;
};

type NoteRow = {
  id: number;
  category_id: number;
  title: string;
  content: string;
  created_at: number;
  updated_at: number;
};

type GameScoreRow = {
  high_score: number;
};

function mapCategory(row: unknown): Category {
  const category = row as CategoryRow;
  return {
    id: category.id,
    name: category.name,
    isSystem: category.is_system === 1,
    createdAt: category.created_at,
  };
}

function mapNote(row: unknown): Note {
  const note = row as NoteRow;
  return {
    id: note.id,
    categoryId: note.category_id,
    title: note.title,
    content: note.content,
    createdAt: note.created_at,
    updatedAt: note.updated_at,
  };
}

export function createMemoRepository(
  database: DatabaseClient,
  now: () => number = Date.now,
) {
  async function listCategories() {
    const rows = await database.getAllAsync(
      `SELECT id, name, is_system, created_at
       FROM categories
       ORDER BY is_system DESC, created_at ASC, id ASC`,
    );
    return rows.map(mapCategory);
  }

  async function getCategory(id: number) {
    const row = await database.getFirstAsync(
      `SELECT id, name, is_system, created_at
       FROM categories
       WHERE id = ?`,
      [id],
    );
    return row ? mapCategory(row) : null;
  }

  async function getNote(id: number) {
    const row = await database.getFirstAsync(
      `SELECT id, category_id, title, content, created_at, updated_at
       FROM notes
       WHERE id = ?`,
      [id],
    );
    return row ? mapNote(row) : null;
  }

  return {
    async initializeDatabase() {
      await database.execAsync(`
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS categories (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          is_system INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0, 1)),
          created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS notes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          category_id INTEGER NOT NULL,
          title TEXT NOT NULL DEFAULT '',
          content TEXT NOT NULL DEFAULT '',
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL,
          FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS game_scores (
          game TEXT PRIMARY KEY NOT NULL,
          high_score INTEGER NOT NULL DEFAULT 0 CHECK (high_score >= 0)
        );

        CREATE INDEX IF NOT EXISTS idx_notes_category_updated
        ON notes(category_id, updated_at DESC);
      `);
      await database.runAsync(
        `INSERT OR IGNORE INTO categories (name, is_system, created_at)
         VALUES (?, ?, ?)`,
        ['未分类', 1, now()],
      );
    },

    async getSnakeHighScore() {
      const row = await database.getFirstAsync(
        `SELECT high_score
         FROM game_scores
         WHERE game = ?`,
        ['snake'],
      );
      return row ? (row as GameScoreRow).high_score : 0;
    },

    async saveSnakeHighScore(score: number) {
      await database.runAsync(
        `INSERT INTO game_scores (game, high_score)
         VALUES (?, ?)
         ON CONFLICT(game) DO UPDATE SET
           high_score = MAX(game_scores.high_score, excluded.high_score)`,
        ['snake', score],
      );
    },

    listCategories,

    async createCategory(input: string) {
      const categories = await listCategories();
      const name = validateCategoryName(input, categories);
      const result = await database.runAsync(
        `INSERT INTO categories (name, is_system, created_at)
         VALUES (?, ?, ?)`,
        [name, 0, now()],
      );
      const category = await getCategory(result.lastInsertRowId);
      if (!category) {
        throw new Error('分类创建失败');
      }
      return category;
    },

    async renameCategory(id: number, input: string) {
      const category = await getCategory(id);
      if (!category) {
        throw new Error('分类不存在');
      }
      assertCategoryCanBeChanged(category);
      const categories = await listCategories();
      const name = validateCategoryName(input, categories, id);
      await database.runAsync(`UPDATE categories SET name = ? WHERE id = ?`, [
        name,
        id,
      ]);
      const updated = await getCategory(id);
      if (!updated) {
        throw new Error('分类改名失败');
      }
      return updated;
    },

    async deleteCategory(id: number) {
      const category = await getCategory(id);
      if (!category) {
        throw new Error('分类不存在');
      }
      assertCategoryCanBeChanged(category);
      await database.runAsync(`DELETE FROM categories WHERE id = ?`, [id]);
    },

    async listNotes(categoryId: number) {
      const rows = await database.getAllAsync(
        `SELECT id, category_id, title, content, created_at, updated_at
         FROM notes
         WHERE category_id = ?
         ORDER BY updated_at DESC, id DESC`,
        [categoryId],
      );
      return rows.map(mapNote);
    },

    getNote,

    async createNote(input: CreateNoteInput) {
      if (isBlankNote(input)) {
        return null;
      }
      const timestamp = now();
      const result = await database.runAsync(
        `INSERT INTO notes
          (category_id, title, content, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
        [input.categoryId, input.title, input.content, timestamp, timestamp],
      );
      return {
        id: result.lastInsertRowId,
        categoryId: input.categoryId,
        title: input.title,
        content: input.content,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
    },

    async updateNote(id: number, input: UpdateNoteInput) {
      const existing = await getNote(id);
      if (!existing) {
        throw new Error('笔记不存在');
      }
      if (isBlankNote(input)) {
        await database.runAsync(`DELETE FROM notes WHERE id = ?`, [id]);
        return null;
      }
      await database.runAsync(
        `UPDATE notes
         SET category_id = ?, title = ?, content = ?, updated_at = ?
         WHERE id = ?`,
        [input.categoryId, input.title, input.content, now(), id],
      );
      return getNote(id);
    },

    async deleteNote(id: number) {
      await database.runAsync(`DELETE FROM notes WHERE id = ?`, [id]);
    },
  };
}

type MemoRepository = ReturnType<typeof createMemoRepository>;

let repositoryPromise: Promise<MemoRepository> | undefined;

async function getRepository() {
  if (!repositoryPromise) {
    repositoryPromise = getDatabaseClient().then((database) =>
      createMemoRepository(database),
    );
  }
  return repositoryPromise;
}

export async function initializeDatabase() {
  return (await getRepository()).initializeDatabase();
}

export async function listCategories() {
  return (await getRepository()).listCategories();
}

export async function createCategory(name: string) {
  return (await getRepository()).createCategory(name);
}

export async function renameCategory(id: number, name: string) {
  return (await getRepository()).renameCategory(id, name);
}

export async function deleteCategory(id: number) {
  return (await getRepository()).deleteCategory(id);
}

export async function listNotes(categoryId: number) {
  return (await getRepository()).listNotes(categoryId);
}

export async function getNote(id: number) {
  return (await getRepository()).getNote(id);
}

export async function createNote(input: CreateNoteInput) {
  return (await getRepository()).createNote(input);
}

export async function updateNote(id: number, input: UpdateNoteInput) {
  return (await getRepository()).updateNote(id, input);
}

export async function deleteNote(id: number) {
  return (await getRepository()).deleteNote(id);
}

export async function getSnakeHighScore() {
  return (await getRepository()).getSnakeHighScore();
}

export async function saveSnakeHighScore(score: number) {
  return (await getRepository()).saveSnakeHighScore(score);
}
