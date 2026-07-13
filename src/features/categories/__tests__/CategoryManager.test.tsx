import { useState } from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  createCategory,
  deleteCategory,
  listCategories,
  renameCategory,
} from '@/db/repository';
import { CategoryManager } from '../CategoryManager';
import { CategoryTabs } from '../CategoryTabs';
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
const initialCategories = [uncategorized, study];

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function CategoryManagerHarness() {
  const [visible, setVisible] = useState(true);
  const categoryState = useCategories();
  const selectedCategory = categoryState.categories.find(
    (category) => category.id === categoryState.selectedCategoryId,
  );

  return (
    <View>
      <Pressable
        accessibilityLabel="打开分类管理"
        accessibilityRole="button"
        onPress={() => setVisible(true)}>
        <Text>打开分类管理</Text>
      </Pressable>
      <Text accessibilityLabel="当前分类">
        {selectedCategory?.name ?? '暂无分类'}
      </Text>
      {categoryState.loadError ? (
        <Text accessibilityLabel="分类加载错误">{categoryState.loadError}</Text>
      ) : null}
      <CategoryTabs
        categories={categoryState.categories}
        onSelect={categoryState.selectCategory}
        selectedCategoryId={categoryState.selectedCategoryId}
      />
      <CategoryManager
        categories={categoryState.categories}
        onClose={() => setVisible(false)}
        onCreate={categoryState.createCategory}
        onDelete={categoryState.deleteCategory}
        onRename={categoryState.renameCategory}
        visible={visible}
      />
    </View>
  );
}

describe('CategoryManager', () => {
  beforeEach(() => {
    mockedListCategories.mockReset();
    mockedCreateCategory.mockReset();
    mockedRenameCategory.mockReset();
    mockedDeleteCategory.mockReset();
    mockedListCategories.mockResolvedValue(initialCategories);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('creates a category, refreshes the list and selects it', async () => {
    const work = {
      id: 3,
      name: '工作',
      isSystem: false,
      createdAt: 3,
    };
    mockedCreateCategory.mockResolvedValue(work);
    mockedListCategories
      .mockResolvedValueOnce(initialCategories)
      .mockResolvedValueOnce([...initialCategories, work]);
    const view = await render(<CategoryManagerHarness />);

    await fireEvent.changeText(
      await view.findByLabelText('新分类名称'),
      '  工作  ',
    );
    await fireEvent.press(view.getByRole('button', { name: '新增分类' }));

    await waitFor(() =>
      expect(mockedCreateCategory).toHaveBeenCalledWith('  工作  '),
    );
    await waitFor(() =>
      expect(view.getByLabelText('当前分类').props.children).toBe('工作'),
    );
    expect(
      view.getByRole('tab', { name: '工作' }).props.accessibilityState.selected,
    ).toBe(true);
  });

  it('finishes creation successfully when the follow-up refresh fails', async () => {
    const work = {
      id: 3,
      name: '工作',
      isSystem: false,
      createdAt: 3,
    };
    mockedCreateCategory.mockResolvedValue(work);
    mockedListCategories
      .mockResolvedValueOnce(initialCategories)
      .mockRejectedValueOnce(new Error('database is locked'));
    const view = await render(<CategoryManagerHarness />);

    await fireEvent.changeText(
      await view.findByLabelText('新分类名称'),
      '工作',
    );
    await fireEvent.press(view.getByRole('button', { name: '新增分类' }));

    await waitFor(() =>
      expect(view.getByLabelText('当前分类').props.children).toBe('工作'),
    );
    expect(view.getByLabelText('新分类名称').props.value).toBe('');
    expect(
      view.getByRole('tab', { name: '工作' }).props.accessibilityState.selected,
    ).toBe(true);
    expect(await view.findByLabelText('分类加载错误')).toHaveTextContent(
      '分类加载失败，请重试。',
    );
    expect(view.queryByText('分类操作失败，请重试。')).toBeNull();
  });

  it('shows repository validation errors when creation fails', async () => {
    mockedCreateCategory.mockRejectedValue(new Error('分类名称不能重复'));
    const view = await render(<CategoryManagerHarness />);

    await fireEvent.changeText(await view.findByLabelText('新分类名称'), '学习');
    await fireEvent.press(view.getByRole('button', { name: '新增分类' }));

    expect(await view.findByText('分类名称不能重复')).toBeTruthy();
  });

  it('hides technical errors behind a user-friendly operation message', async () => {
    mockedCreateCategory.mockRejectedValue(new Error('database is locked'));
    const view = await render(<CategoryManagerHarness />);

    await fireEvent.changeText(await view.findByLabelText('新分类名称'), '工作');
    await fireEvent.press(view.getByRole('button', { name: '新增分类' }));

    expect(
      await view.findByText('分类操作失败，请重试。'),
    ).toBeTruthy();
    expect(view.queryByText('database is locked')).toBeNull();
  });

  it('resets draft, editing state and errors after closing and reopening', async () => {
    mockedRenameCategory.mockRejectedValue(new Error('分类名称不能重复'));
    const view = await render(<CategoryManagerHarness />);

    await fireEvent.changeText(
      await view.findByLabelText('新分类名称'),
      '草稿分类',
    );
    await fireEvent.press(view.getByRole('button', { name: '改名 学习' }));
    await fireEvent.changeText(
      view.getByLabelText('编辑分类名称 学习'),
      '课程',
    );
    await fireEvent.press(
      view.getByRole('button', { name: '保存分类名称' }),
    );
    expect(await view.findByText('分类名称不能重复')).toBeTruthy();

    await fireEvent.press(
      view.getByRole('button', { name: '关闭分类管理' }),
    );
    await fireEvent.press(
      view.getByRole('button', { name: '打开分类管理' }),
    );

    expect(view.getByLabelText('新分类名称').props.value).toBe('');
    expect(view.queryByLabelText('编辑分类名称 学习')).toBeNull();
    expect(view.queryByText('分类名称不能重复')).toBeNull();
  });

  it('blocks close button and Android dismissal while submitting', async () => {
    const createRequest = deferred<void>();
    const onClose = jest.fn();
    const onCreate = jest.fn(() => createRequest.promise);
    const view = await render(
      <CategoryManager
        categories={initialCategories}
        onClose={onClose}
        onCreate={onCreate}
        onDelete={jest.fn()}
        onRename={jest.fn()}
        visible
      />,
    );

    await fireEvent.changeText(view.getByLabelText('新分类名称'), '工作');
    await fireEvent.press(view.getByRole('button', { name: '新增分类' }));
    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));

    await fireEvent.press(
      view.getByRole('button', { name: '关闭分类管理' }),
    );
    const modal = view.container.queryAll(
      (instance) => typeof instance.props.onRequestClose === 'function',
    )[0];
    await act(() => modal.props.onRequestClose());
    const closeCallsWhileSubmitting = onClose.mock.calls.length;

    await act(async () => {
      createRequest.resolve();
      await createRequest.promise;
    });
    expect(closeCallsWhileSubmitting).toBe(0);
  });

  it('keeps category editing controls usable around the keyboard and safe area', async () => {
    const view = await render(
      <CategoryManager
        categories={initialCategories}
        onClose={jest.fn()}
        onCreate={jest.fn()}
        onDelete={jest.fn()}
        onRename={jest.fn()}
        visible
      />,
    );

    expect(view.getByTestId('category-manager-keyboard-avoiding')).toBeTruthy();
    const categoryList = view.container.queryAll(
      (instance) => instance.props.keyboardShouldPersistTaps !== undefined,
    )[0];
    expect(categoryList.props.keyboardShouldPersistTaps).toBe('handled');
    const bottomSafeArea = view.container.queryAll(
      (instance) => Array.isArray(instance.props.edges),
    )[0];
    expect(bottomSafeArea.props.edges).toEqual(['bottom']);
  });

  it('keeps long category tabs single-line, bounded and horizontally scrollable', async () => {
    const longCategory = {
      ...study,
      name: '这是一个非常长的分类名称用于检查截断',
    };
    const view = await render(
      <CategoryTabs
        categories={[uncategorized, longCategory]}
        onSelect={jest.fn()}
        selectedCategoryId={longCategory.id}
      />,
    );

    const tab = view.getByRole('tab', { name: longCategory.name });
    const label = view.getByText(longCategory.name);
    const horizontalScroller = view.container.queryAll(
      (instance) => instance.props.horizontal === true,
    )[0];

    expect(horizontalScroller.props.horizontal).toBe(true);
    expect(StyleSheet.flatten(tab.props.style)).toEqual(
      expect.objectContaining({
        minWidth: 64,
        maxWidth: 160,
        minHeight: 44,
      }),
    );
    expect(label.props.numberOfLines).toBe(1);
    expect(label.props.ellipsizeMode).toBe('tail');
  });

  it('keeps category manager action targets at least 44 points high', async () => {
    const view = await render(<CategoryManagerHarness />);

    const createButton = await view.findByRole('button', {
      name: '新增分类',
    });
    const renameButton = view.getByRole('button', { name: '改名 学习' });
    const deleteButton = view.getByRole('button', { name: '删除 学习' });

    expect(StyleSheet.flatten(createButton.props.style).minHeight).toBe(44);
    expect(StyleSheet.flatten(renameButton.props.style).minHeight).toBe(44);
    expect(StyleSheet.flatten(deleteButton.props.style).minHeight).toBe(44);
  });

  it('renames a regular category and keeps it selected', async () => {
    const renamedStudy = { ...study, name: '课程' };
    mockedRenameCategory.mockResolvedValue(renamedStudy);
    mockedListCategories
      .mockResolvedValueOnce(initialCategories)
      .mockResolvedValueOnce([uncategorized, renamedStudy]);
    const view = await render(<CategoryManagerHarness />);

    await fireEvent.press(await view.findByRole('tab', { name: '学习' }));
    await fireEvent.press(view.getByRole('button', { name: '改名 学习' }));
    await fireEvent.changeText(
      view.getByLabelText('编辑分类名称 学习'),
      '课程',
    );
    await fireEvent.press(
      view.getByRole('button', { name: '保存分类名称' }),
    );

    await waitFor(() =>
      expect(mockedRenameCategory).toHaveBeenCalledWith(study.id, '课程'),
    );
    await waitFor(() =>
      expect(view.getByLabelText('当前分类').props.children).toBe('课程'),
    );
  });

  it('cancels editing without renaming the category', async () => {
    const view = await render(<CategoryManagerHarness />);

    await fireEvent.press(
      await view.findByRole('button', { name: '改名 学习' }),
    );
    await fireEvent.changeText(
      view.getByLabelText('编辑分类名称 学习'),
      '课程',
    );
    await fireEvent.press(view.getByRole('button', { name: '取消改名' }));

    expect(view.queryByLabelText('编辑分类名称 学习')).toBeNull();
    expect(mockedRenameCategory).not.toHaveBeenCalled();
  });

  it('cancels deletion without calling the repository', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation();
    const view = await render(<CategoryManagerHarness />);

    await fireEvent.press(
      await view.findByRole('button', { name: '删除 学习' }),
    );
    const buttons = alertSpy.mock.calls[0]?.[2];
    const cancelButton = buttons?.find((button) => button.style === 'cancel');

    await act(async () => cancelButton?.onPress?.());
    expect(mockedDeleteCategory).not.toHaveBeenCalled();
  });

  it('deletes a regular category after confirmation', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation();
    mockedDeleteCategory.mockResolvedValue();
    mockedListCategories
      .mockResolvedValueOnce(initialCategories)
      .mockResolvedValueOnce([uncategorized]);
    const view = await render(<CategoryManagerHarness />);

    await fireEvent.press(await view.findByRole('tab', { name: '学习' }));
    await fireEvent.press(view.getByRole('button', { name: '删除 学习' }));
    expect(alertSpy).toHaveBeenCalledWith(
      '删除分类',
      '删除分类会同步删除其中的笔记，此操作无法撤销。',
      expect.any(Array),
    );
    const buttons = alertSpy.mock.calls[0]?.[2];
    const confirmButton = buttons?.find((button) => button.style === 'destructive');

    await act(async () => {
      confirmButton?.onPress?.();
    });

    await waitFor(() =>
      expect(mockedDeleteCategory).toHaveBeenCalledWith(study.id),
    );
    await waitFor(() =>
      expect(view.getByLabelText('当前分类').props.children).toBe('未分类'),
    );
  });

  it('prevents duplicate submissions while creating a category', async () => {
    let resolveCreation!: (category: typeof study) => void;
    mockedCreateCategory.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreation = resolve;
        }),
    );
    const view = await render(<CategoryManagerHarness />);

    await fireEvent.changeText(await view.findByLabelText('新分类名称'), '工作');
    const createButton = view.getByRole('button', { name: '新增分类' });
    await fireEvent.press(createButton);
    await fireEvent.press(createButton);

    expect(mockedCreateCategory).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveCreation({ ...study, id: 3, name: '工作' });
    });
    await waitFor(() => expect(mockedListCategories).toHaveBeenCalledTimes(2));
  });

  it('does not offer rename or delete actions for the system category', async () => {
    const view = await render(<CategoryManagerHarness />);

    await view.findByText('系统分类');
    expect(
      view.queryByRole('button', { name: '改名 未分类' }),
    ).toBeNull();
    expect(
      view.queryByRole('button', { name: '删除 未分类' }),
    ).toBeNull();
  });
});
