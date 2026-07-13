import { act, renderHook, waitFor } from '@testing-library/react-native';

import {
  createCategory,
  deleteCategory,
  listCategories,
  renameCategory,
} from '@/db/repository';
import { useCategories } from '../useCategories';

jest.mock('@/db/repository', () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
  renameCategory: jest.fn(),
  deleteCategory: jest.fn(),
}));

const mockedListCategories = jest.mocked(listCategories);
const mockedCreateCategory = jest.mocked(createCategory);
const mockedRenameCategory = jest.mocked(renameCategory);
const mockedDeleteCategory = jest.mocked(deleteCategory);

const uncategorized = {
  id: 1,
  name: '未分类',
  isSystem: true,
  createdAt: 1,
};
const study = {
  id: 2,
  name: '学习',
  isSystem: false,
  createdAt: 2,
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, reject, resolve };
}

describe('useCategories', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedListCategories.mockResolvedValue([uncategorized]);
  });

  it('blocks system category deletion before calling the repository', async () => {
    const hook = await renderHook(() => useCategories());
    await waitFor(() => expect(hook.result.current.categories).toHaveLength(1));

    await act(async () => {
      await expect(hook.result.current.deleteCategory(1)).rejects.toThrow(
        '未分类不能改名或删除',
      );
    });
    expect(mockedDeleteCategory).not.toHaveBeenCalled();
  });

  it('keeps only the latest refresh result when requests finish out of order', async () => {
    const initialRequest = deferred<(typeof uncategorized)[]>();
    const olderRefresh = deferred<(typeof uncategorized)[]>();
    const latestCategories = [
      uncategorized,
      { id: 3, name: '工作', isSystem: false, createdAt: 3 },
    ];
    const latestRefresh = deferred<typeof latestCategories>();
    mockedListCategories
      .mockReturnValueOnce(initialRequest.promise)
      .mockReturnValueOnce(olderRefresh.promise)
      .mockReturnValueOnce(latestRefresh.promise);
    const hook = await renderHook(() => useCategories());
    await waitFor(() => expect(mockedListCategories).toHaveBeenCalledTimes(1));

    let olderPromise!: Promise<unknown>;
    let latestPromise!: Promise<unknown>;
    await act(() => {
      olderPromise = hook.result.current.refreshCategories();
      latestPromise = hook.result.current.refreshCategories(3);
    });

    await act(async () => {
      latestRefresh.resolve(latestCategories);
      await latestPromise;
    });
    await act(async () => {
      olderRefresh.reject(new Error('stale refresh failed'));
      await olderPromise.catch(() => undefined);
      initialRequest.resolve([uncategorized]);
      await Promise.resolve();
    });

    expect(hook.result.current.categories).toEqual(latestCategories);
    expect(hook.result.current.selectedCategoryId).toBe(3);
    expect(hook.result.current.loadError).toBeNull();
    expect(hook.result.current.isLoading).toBe(false);
  });

  it('does not let an older request clear loading while the latest request is pending', async () => {
    const initialRequest = deferred<(typeof uncategorized)[]>();
    const latestRequest = deferred<(typeof uncategorized)[]>();
    mockedListCategories
      .mockReturnValueOnce(initialRequest.promise)
      .mockReturnValueOnce(latestRequest.promise);
    const hook = await renderHook(() => useCategories());
    await waitFor(() => expect(mockedListCategories).toHaveBeenCalledTimes(1));

    let refreshPromise!: Promise<unknown>;
    await act(() => {
      refreshPromise = hook.result.current.refreshCategories();
    });
    await act(async () => {
      initialRequest.resolve([uncategorized]);
      await Promise.resolve();
    });
    const loadingWhileLatestRequestWasPending =
      hook.result.current.isLoading;

    await act(async () => {
      latestRequest.resolve([uncategorized]);
      await refreshPromise;
    });
    expect(loadingWhileLatestRequestWasPending).toBe(true);
    expect(hook.result.current.isLoading).toBe(false);
  });

  it('keeps a created category selected when the follow-up refresh fails', async () => {
    const work = { id: 3, name: '工作', isSystem: false, createdAt: 3 };
    mockedCreateCategory.mockResolvedValue(work);
    mockedListCategories
      .mockResolvedValueOnce([uncategorized, study])
      .mockRejectedValueOnce(new Error('refresh failed'));
    const hook = await renderHook(() => useCategories());
    await waitFor(() => expect(hook.result.current.categories).toHaveLength(2));

    await act(async () => {
      await expect(
        hook.result.current.createCategory('工作'),
      ).resolves.toBeUndefined();
    });

    expect(hook.result.current.categories).toEqual([
      uncategorized,
      study,
      work,
    ]);
    expect(hook.result.current.selectedCategoryId).toBe(work.id);
    expect(hook.result.current.loadError).toBe('分类加载失败，请重试。');
    expect(hook.result.current.isLoading).toBe(false);
  });

  it('keeps a renamed category when the follow-up refresh fails', async () => {
    const renamedStudy = { ...study, name: '课程' };
    mockedRenameCategory.mockResolvedValue(renamedStudy);
    mockedListCategories
      .mockResolvedValueOnce([uncategorized, study])
      .mockRejectedValueOnce(new Error('refresh failed'));
    const hook = await renderHook(() => useCategories());
    await waitFor(() => expect(hook.result.current.categories).toHaveLength(2));
    await act(() => hook.result.current.selectCategory(study.id));

    await act(async () => {
      await expect(
        hook.result.current.renameCategory(study.id, '课程'),
      ).resolves.toBeUndefined();
    });

    expect(hook.result.current.categories).toEqual([
      uncategorized,
      renamedStudy,
    ]);
    expect(hook.result.current.selectedCategoryId).toBe(study.id);
    expect(hook.result.current.loadError).toBe('分类加载失败，请重试。');
  });

  it('keeps a deleted category removed when the follow-up refresh fails', async () => {
    mockedDeleteCategory.mockResolvedValue();
    mockedListCategories
      .mockResolvedValueOnce([uncategorized, study])
      .mockRejectedValueOnce(new Error('refresh failed'));
    const hook = await renderHook(() => useCategories());
    await waitFor(() => expect(hook.result.current.categories).toHaveLength(2));
    await act(() => hook.result.current.selectCategory(study.id));

    await act(async () => {
      await expect(
        hook.result.current.deleteCategory(study.id),
      ).resolves.toBeUndefined();
    });

    expect(hook.result.current.categories).toEqual([uncategorized]);
    expect(hook.result.current.selectedCategoryId).toBe(uncategorized.id);
    expect(hook.result.current.loadError).toBe('分类加载失败，请重试。');
  });

  it('does not refresh or update after unmounting during a write', async () => {
    const createRequest = deferred<{
      id: number;
      name: string;
      isSystem: boolean;
      createdAt: number;
    }>();
    mockedCreateCategory.mockReturnValue(createRequest.promise);
    const hook = await renderHook(() => useCategories());
    await waitFor(() => expect(hook.result.current.categories).toHaveLength(1));

    let createPromise!: Promise<void>;
    await act(() => {
      createPromise = hook.result.current.createCategory('工作');
    });
    await hook.unmount();
    createRequest.resolve({
      id: 3,
      name: '工作',
      isSystem: false,
      createdAt: 3,
    });
    await createPromise;

    expect(mockedListCategories).toHaveBeenCalledTimes(1);
  });
});
