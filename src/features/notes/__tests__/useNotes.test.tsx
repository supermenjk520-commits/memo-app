import { act, renderHook, waitFor } from '@testing-library/react-native';

import { listNotes } from '@/db/repository';
import type { Note } from '@/db/types';
import { useNotes } from '../useNotes';

jest.mock('@/db/repository', () => ({
  listNotes: jest.fn(),
}));

const mockedListNotes = jest.mocked(listNotes);

const firstCategoryNotes: Note[] = [
  {
    id: 1,
    categoryId: 1,
    title: '较早',
    content: '',
    createdAt: 1,
    updatedAt: 10,
  },
];

const secondCategoryNotes: Note[] = [
  {
    id: 3,
    categoryId: 2,
    title: '较新',
    content: '',
    createdAt: 3,
    updatedAt: 30,
  },
  {
    id: 2,
    categoryId: 2,
    title: '较早',
    content: '',
    createdAt: 2,
    updatedAt: 20,
  },
];

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, reject, resolve };
}

describe('useNotes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('reloads notes when the selected category changes', async () => {
    mockedListNotes
      .mockResolvedValueOnce(firstCategoryNotes)
      .mockResolvedValueOnce(secondCategoryNotes);
    const hook = await renderHook(
      ({ categoryId }: { categoryId: number | null }) =>
        useNotes(categoryId),
      { initialProps: { categoryId: 1 as number | null } },
    );

    await waitFor(() =>
      expect(hook.result.current.notes).toEqual(firstCategoryNotes),
    );

    await hook.rerender({ categoryId: 2 });

    await waitFor(() =>
      expect(hook.result.current.notes).toEqual(secondCategoryNotes),
    );
    expect(mockedListNotes.mock.calls).toEqual([[1], [2]]);
  });

  it('keeps current notes while the same category refresh is pending', async () => {
    const refreshRequest = deferred<Note[]>();
    mockedListNotes
      .mockResolvedValueOnce(firstCategoryNotes)
      .mockReturnValueOnce(refreshRequest.promise);
    const hook = await renderHook(() => useNotes(1));

    await waitFor(() =>
      expect(hook.result.current.notes).toEqual(firstCategoryNotes),
    );

    await act(async () => {
      void hook.result.current.refreshNotes().catch(() => undefined);
      await Promise.resolve();
    });
    await waitFor(() => expect(mockedListNotes).toHaveBeenCalledTimes(2));

    expect(hook.result.current.notes).toEqual(firstCategoryNotes);
    expect(hook.result.current.isLoading).toBe(true);

    await act(async () => {
      refreshRequest.resolve(secondCategoryNotes);
      await refreshRequest.promise;
    });
    expect(hook.result.current.notes).toEqual(secondCategoryNotes);
  });

  it('keeps current notes and shows a friendly error when refresh fails', async () => {
    const refreshRequest = deferred<Note[]>();
    mockedListNotes
      .mockResolvedValueOnce(firstCategoryNotes)
      .mockReturnValueOnce(refreshRequest.promise);
    const hook = await renderHook(() => useNotes(1));

    await waitFor(() =>
      expect(hook.result.current.notes).toEqual(firstCategoryNotes),
    );

    await act(async () => {
      void hook.result.current.refreshNotes().catch(() => undefined);
      await Promise.resolve();
    });
    await waitFor(() => expect(mockedListNotes).toHaveBeenCalledTimes(2));

    await act(async () => {
      refreshRequest.reject(new Error('database is locked'));
      await refreshRequest.promise.catch(() => undefined);
    });

    expect(hook.result.current.notes).toEqual(firstCategoryNotes);
    expect(hook.result.current.loadError).toBe(
      '笔记加载失败，请重试。',
    );
    expect(hook.result.current.isLoading).toBe(false);
  });

  it('hides the previous category while the next category is loading', async () => {
    const nextCategoryRequest = deferred<Note[]>();
    mockedListNotes
      .mockResolvedValueOnce(firstCategoryNotes)
      .mockReturnValueOnce(nextCategoryRequest.promise);
    const hook = await renderHook(
      ({ categoryId }: { categoryId: number }) => useNotes(categoryId),
      { initialProps: { categoryId: 1 } },
    );

    await waitFor(() =>
      expect(hook.result.current.notes).toEqual(firstCategoryNotes),
    );

    await hook.rerender({ categoryId: 2 });
    await waitFor(() => expect(mockedListNotes).toHaveBeenCalledWith(2));

    expect(hook.result.current.notes).toEqual([]);
    expect(hook.result.current.isLoading).toBe(true);

    await act(async () => {
      nextCategoryRequest.resolve(secondCategoryNotes);
      await nextCategoryRequest.promise;
    });
  });

  it('sorts repository results by update time and id descending', async () => {
    mockedListNotes.mockResolvedValue([
      secondCategoryNotes[1],
      secondCategoryNotes[0],
    ]);
    const hook = await renderHook(() => useNotes(2));

    await waitFor(() =>
      expect(hook.result.current.notes.map((note) => note.id)).toEqual([3, 2]),
    );
  });

  it('keeps only the latest category request result', async () => {
    const olderRequest = deferred<Note[]>();
    const latestRequest = deferred<Note[]>();
    mockedListNotes
      .mockReturnValueOnce(olderRequest.promise)
      .mockReturnValueOnce(latestRequest.promise);
    const hook = await renderHook(
      ({ categoryId }: { categoryId: number | null }) =>
        useNotes(categoryId),
      { initialProps: { categoryId: 1 as number | null } },
    );
    await waitFor(() => expect(mockedListNotes).toHaveBeenCalledWith(1));

    await hook.rerender({ categoryId: 2 });
    await waitFor(() => expect(mockedListNotes).toHaveBeenCalledWith(2));

    await act(async () => {
      latestRequest.resolve(secondCategoryNotes);
      await latestRequest.promise;
    });
    await act(async () => {
      olderRequest.resolve(firstCategoryNotes);
      await olderRequest.promise;
    });

    expect(hook.result.current.notes).toEqual(secondCategoryNotes);
    expect(hook.result.current.isLoading).toBe(false);
  });

  it('does not update state after unmounting', async () => {
    const request = deferred<Note[]>();
    mockedListNotes.mockReturnValue(request.promise);
    const hook = await renderHook(() => useNotes(1));
    await waitFor(() => expect(mockedListNotes).toHaveBeenCalledTimes(1));

    await hook.unmount();
    await act(async () => {
      request.resolve(firstCategoryNotes);
      await request.promise;
    });

    expect(mockedListNotes).toHaveBeenCalledTimes(1);
  });

  it('turns unknown repository failures into a friendly error', async () => {
    mockedListNotes.mockRejectedValue(new Error('database is locked'));
    const hook = await renderHook(() => useNotes(1));

    await waitFor(() =>
      expect(hook.result.current.loadError).toBe(
        '笔记加载失败，请重试。',
      ),
    );
    expect(hook.result.current.loadError).not.toContain('database');
  });

  it('clears notes without querying when there is no selected category', async () => {
    const hook = await renderHook(() => useNotes(null));

    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    expect(hook.result.current.notes).toEqual([]);
    expect(mockedListNotes).not.toHaveBeenCalled();
  });
});
