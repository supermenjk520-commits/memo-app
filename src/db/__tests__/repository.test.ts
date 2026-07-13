import { createMemoRepository, type DatabaseClient } from '../repository';

function createDatabase(overrides: Partial<DatabaseClient> = {}): DatabaseClient {
  return {
    execAsync: jest.fn(async () => undefined),
    runAsync: jest.fn(async () => ({ lastInsertRowId: 3, changes: 1 })),
    getAllAsync: jest.fn(async () => []),
    getFirstAsync: jest.fn(async () => null),
    ...overrides,
  };
}

describe('memo repository', () => {
  it('initializes schema, enables foreign keys and creates one system category', async () => {
    const database = createDatabase();
    const repository = createMemoRepository(database, () => 1000);

    await repository.initializeDatabase();

    expect(database.execAsync).toHaveBeenCalledWith(
      expect.stringContaining('PRAGMA foreign_keys = ON'),
    );
    expect(database.execAsync).toHaveBeenCalledWith(
      expect.stringContaining('ON DELETE CASCADE'),
    );
    expect(database.runAsync).toHaveBeenCalledWith(
      expect.stringContaining('INSERT OR IGNORE INTO categories'),
      ['未分类', 1, 1000],
    );
  });

  it('initializes the game score table', async () => {
    const database = createDatabase();
    const repository = createMemoRepository(database, () => 1000);

    await repository.initializeDatabase();

    expect(database.execAsync).toHaveBeenCalledWith(
      expect.stringContaining('CREATE TABLE IF NOT EXISTS game_scores'),
    );
  });

  it('returns zero when the snake high score has not been saved', async () => {
    const database = createDatabase({
      getFirstAsync: jest.fn(async () => null),
    });
    const repository = createMemoRepository(database);

    await expect(repository.getSnakeHighScore()).resolves.toBe(0);
    expect(database.getFirstAsync).toHaveBeenCalledWith(
      expect.stringContaining('FROM game_scores'),
      ['snake'],
    );
  });

  it('reads the saved snake high score', async () => {
    const database = createDatabase({
      getFirstAsync: jest.fn(async () => ({ high_score: 12 })),
    });
    const repository = createMemoRepository(database);

    await expect(repository.getSnakeHighScore()).resolves.toBe(12);
  });

  it('upserts the snake high score without lowering it', async () => {
    const database = createDatabase();
    const repository = createMemoRepository(database);

    await repository.saveSnakeHighScore(12);

    expect(database.runAsync).toHaveBeenCalledWith(
      expect.stringContaining(
        'MAX(game_scores.high_score, excluded.high_score)',
      ),
      ['snake', 12],
    );
  });

  it('trims a category name before inserting it', async () => {
    const database = createDatabase({
      getFirstAsync: jest.fn(async () => ({
        id: 3,
        name: '学习',
        is_system: 0,
        created_at: 1000,
      })),
    });
    const repository = createMemoRepository(database, () => 1000);

    const category = await repository.createCategory('  学习  ');

    expect(database.runAsync).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO categories'),
      ['学习', 0, 1000],
    );
    expect(category).toEqual({
      id: 3,
      name: '学习',
      isSystem: false,
      createdAt: 1000,
    });
  });

  it('does not rename the system category', async () => {
    const database = createDatabase({
      getFirstAsync: jest.fn(async () => ({
        id: 1,
        name: '未分类',
        is_system: 1,
        created_at: 1000,
      })),
    });
    const repository = createMemoRepository(database, () => 2000);

    await expect(repository.renameCategory(1, '其他')).rejects.toThrow(
      '未分类不能改名或删除',
    );
    expect(database.runAsync).not.toHaveBeenCalled();
  });

  it('lists notes by updated time descending and maps database fields', async () => {
    const database = createDatabase({
      getAllAsync: jest.fn(async () => [
        {
          id: 4,
          category_id: 2,
          title: '',
          content: '正文',
          created_at: 1000,
          updated_at: 3000,
        },
      ]),
    });
    const repository = createMemoRepository(database, () => 4000);

    const notes = await repository.listNotes(2);

    expect(database.getAllAsync).toHaveBeenCalledWith(
      expect.stringContaining('ORDER BY updated_at DESC'),
      [2],
    );
    expect(notes[0]).toEqual({
      id: 4,
      categoryId: 2,
      title: '',
      content: '正文',
      createdAt: 1000,
      updatedAt: 3000,
    });
  });

  it('does not create a fully blank note', async () => {
    const database = createDatabase();
    const repository = createMemoRepository(database, () => 1000);

    const note = await repository.createNote({
      categoryId: 1,
      title: ' ',
      content: '\n',
    });

    expect(note).toBeNull();
    expect(database.runAsync).not.toHaveBeenCalled();
  });

  it('returns the inserted note without reading it back', async () => {
    const database = createDatabase({
      runAsync: jest.fn(async () => ({
        lastInsertRowId: 8,
        changes: 1,
      })),
      getFirstAsync: jest.fn(async () => {
        throw new Error('readback failed');
      }),
    });
    const repository = createMemoRepository(database, () => 2500);

    const note = await repository.createNote({
      categoryId: 2,
      title: 'new title',
      content: 'new content',
    });

    expect(database.runAsync).toHaveBeenCalledTimes(1);
    expect(database.runAsync).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO notes'),
      [2, 'new title', 'new content', 2500, 2500],
    );
    expect(database.getFirstAsync).not.toHaveBeenCalled();
    expect(note).toEqual({
      id: 8,
      categoryId: 2,
      title: 'new title',
      content: 'new content',
      createdAt: 2500,
      updatedAt: 2500,
    });
  });

  it('updates content and updated time without changing created time', async () => {
    const getFirstAsync = jest
      .fn()
      .mockResolvedValueOnce({
        id: 8,
        category_id: 1,
        title: '旧标题',
        content: '旧正文',
        created_at: 1000,
        updated_at: 1500,
      })
      .mockResolvedValueOnce({
        id: 8,
        category_id: 1,
        title: '新标题',
        content: '新正文',
        created_at: 1000,
        updated_at: 2500,
      });
    const database = createDatabase({ getFirstAsync });
    const repository = createMemoRepository(database, () => 2500);

    const note = await repository.updateNote(8, {
      categoryId: 1,
      title: '新标题',
      content: '新正文',
    });

    const updateSql = (database.runAsync as jest.Mock).mock.calls[0][0] as string;
    expect(updateSql).not.toContain('created_at');
    expect(database.runAsync).toHaveBeenCalledWith(
      expect.stringContaining('updated_at = ?'),
      [1, '新标题', '新正文', 2500, 8],
    );
    expect(note?.createdAt).toBe(1000);
    expect(note?.updatedAt).toBe(2500);
  });
});
