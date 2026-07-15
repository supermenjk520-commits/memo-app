import { useEffect } from 'react';
import {
  act,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react-native';
import { router, useFocusEffect } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { listCategories, listNotes } from '@/db/repository';
import type { Note } from '@/db/types';
import { spacing } from '@/theme';
import HomeScreen from '../index';

jest.mock('@/db/repository', () => ({
  listCategories: jest.fn(),
  listNotes: jest.fn(),
  createCategory: jest.fn(),
  renameCategory: jest.fn(),
  deleteCategory: jest.fn(),
}));

const mockedListCategories = jest.mocked(listCategories);
const mockedListNotes = jest.mocked(listNotes);
const mockedRouterPush = jest.mocked(router.push);
const mockedUseFocusEffect = jest.mocked(useFocusEffect);
const mockedUseSafeAreaInsets = jest.mocked(useSafeAreaInsets);
type FocusEffect = Parameters<typeof useFocusEffect>[0];

let activeFocusEffect: FocusEffect | null = null;
let activeFocusCleanup: void | (() => void);
let isScreenFocused = false;

function useFocusEffectMock(effect: FocusEffect) {
  useEffect(() => {
    activeFocusEffect = effect;
    if (isScreenFocused) {
      activeFocusCleanup = effect();
    }
    return () => {
      if (activeFocusEffect === effect) {
        if (typeof activeFocusCleanup === 'function') {
          activeFocusCleanup();
        }
        activeFocusCleanup = undefined;
        activeFocusEffect = null;
      }
    };
  }, [effect]);
}

async function focusScreen() {
  await act(async () => {
    if (!isScreenFocused) {
      isScreenFocused = true;
      activeFocusCleanup = activeFocusEffect?.();
    }
    await Promise.resolve();
  });
}

async function blurScreen() {
  await act(async () => {
    if (isScreenFocused) {
      if (typeof activeFocusCleanup === 'function') {
        activeFocusCleanup();
      }
      activeFocusCleanup = undefined;
      isScreenFocused = false;
    }
    await Promise.resolve();
  });
}

const categories = [
  { id: 1, name: '未分类', isSystem: true, createdAt: 1 },
  { id: 2, name: '学习', isSystem: false, createdAt: 2 },
];
const refreshedNote: Note = {
  id: 9,
  categoryId: 1,
  title: '聚焦后更新',
  content: '从编辑页返回后显示',
  createdAt: 10,
  updatedAt: 20,
};

describe('HomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    activeFocusEffect = null;
    activeFocusCleanup = undefined;
    isScreenFocused = false;
    mockedUseFocusEffect.mockImplementation(useFocusEffectMock);
    mockedUseSafeAreaInsets.mockReturnValue({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    mockedListCategories.mockResolvedValue(categories);
    mockedListNotes.mockResolvedValue([]);
  });

  it('shows the memo title, default category, empty state and create action', async () => {
    const view = await render(<HomeScreen />);

    expect(view.getByText('备忘录')).toBeTruthy();
    await waitFor(() => expect(view.getByText('未分类')).toBeTruthy());
    expect(view.getByText('还没有笔记')).toBeTruthy();
    expect(view.getByLabelText('新建笔记')).toBeTruthy();
  });

  it('keeps the FAB and header controls clear of safe areas and long text', async () => {
    mockedUseSafeAreaInsets.mockReturnValue({
      top: 0,
      right: 0,
      bottom: 34,
      left: 0,
    });
    const view = await render(<HomeScreen />);

    await view.findByRole('tab', { name: '未分类' });
    const createButton = view.getByRole('button', { name: '新建笔记' });
    const manageButton = view.getByRole('button', { name: '分类管理' });
    const title = view.getByText('备忘录');
    const eyebrow = view.getByText('离线保存');

    expect(StyleSheet.flatten(createButton.props.style)).toEqual(
      expect.objectContaining({
        bottom: spacing.lg + 34,
        height: 56,
        width: 56,
      }),
    );
    expect(StyleSheet.flatten(manageButton.props.style)).toEqual(
      expect.objectContaining({
        flexShrink: 0,
        minHeight: 44,
      }),
    );
    expect(StyleSheet.flatten(title.parent?.props.style)).toEqual(
      expect.objectContaining({
        flex: 1,
        minWidth: 0,
      }),
    );
    expect(title.props.numberOfLines).toBe(1);
    expect(title.props.ellipsizeMode).toBe('tail');
    expect(eyebrow.props.numberOfLines).toBe(1);
  });

  it('loads categories and lets the user switch the selected category', async () => {
    const view = await render(<HomeScreen />);

    const uncategorizedTab = await view.findByRole('tab', { name: '未分类' });
    const studyTab = view.getByRole('tab', { name: '学习' });

    expect(uncategorizedTab.props.accessibilityState.selected).toBe(true);
    await fireEvent.press(studyTab);
    await waitFor(() =>
      expect(
        view.getByRole('tab', { name: '学习' }).props.accessibilityState.selected,
      ).toBe(true),
    );
    await waitFor(() => expect(mockedListNotes).toHaveBeenCalledWith(2));
  });

  it('loads once initially, once on category change, and once when refocused', async () => {
    mockedListNotes
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([refreshedNote]);
    const view = await render(<HomeScreen />);

    await focusScreen();
    const uncategorizedTab = await view.findByRole('tab', {
      name: '未分类',
    });
    const studyTab = view.getByRole('tab', { name: '学习' });

    expect(uncategorizedTab.props.accessibilityState.selected).toBe(true);
    await waitFor(() =>
      expect(mockedListNotes.mock.calls).toEqual([[1]]),
    );

    await fireEvent.press(studyTab);
    await waitFor(() =>
      expect(mockedListNotes.mock.calls).toEqual([[1], [2]]),
    );

    await blurScreen();
    await focusScreen();

    await waitFor(() =>
      expect(mockedListNotes.mock.calls).toEqual([[1], [2], [2]]),
    );
    expect(await view.findByText(refreshedNote.title)).toBeTruthy();
  });

  it('starts a new note in the selected category', async () => {
    const view = await render(<HomeScreen />);

    await view.findByRole('tab', { name: '未分类' });
    await fireEvent.press(
      view.getByRole('button', { name: '新建笔记' }),
    );

    expect(mockedRouterPush).toHaveBeenCalledWith({
      pathname: '/note/[id]',
      params: { categoryId: '1', id: 'new' },
    });
  });

  it('opens the snake game from the home header', async () => {
    const view = await render(<HomeScreen />);

    await view.findByRole('tab', { name: '未分类' });
    await fireEvent.press(
      view.getByRole('button', { name: '打开小游戏' }),
    );

    expect(mockedRouterPush).toHaveBeenCalledWith('/snake');
  });

  it('does not create or navigate when no category is available', async () => {
    mockedListCategories.mockResolvedValue([]);
    const view = await render(<HomeScreen />);

    const createButton = await view.findByRole('button', {
      name: '新建笔记',
    });
    await fireEvent.press(createButton);

    expect(createButton.props.accessibilityState.disabled).toBe(true);
    expect(mockedRouterPush).not.toHaveBeenCalled();
  });

  it('opens and closes category management', async () => {
    const view = await render(<HomeScreen />);

    await waitFor(() => expect(mockedListCategories).toHaveBeenCalledTimes(1));
    await fireEvent.press(view.getByRole('button', { name: '分类管理' }));

    await waitFor(() =>
      expect(view.getByLabelText('分类管理窗口')).toBeTruthy(),
    );
    await fireEvent.press(
      view.getByRole('button', { name: '关闭分类管理' }),
    );
    await waitFor(() =>
      expect(view.queryByLabelText('分类管理窗口')).toBeNull(),
    );
  });

  it('shows a retry action when categories fail to load', async () => {
    mockedListCategories
      .mockRejectedValueOnce(new Error('read failed'))
      .mockResolvedValueOnce(categories);
    const view = await render(<HomeScreen />);

    expect(await view.findByText('分类加载失败，请重试。')).toBeTruthy();
    await fireEvent.press(
      view.getByRole('button', { name: '重新加载分类' }),
    );

    expect(await view.findByRole('tab', { name: '未分类' })).toBeTruthy();
    expect(mockedListCategories).toHaveBeenCalledTimes(2);
  });

  it('keeps the retry action available when reloading fails again', async () => {
    mockedListCategories.mockRejectedValue(new Error('read failed'));
    const view = await render(<HomeScreen />);

    await view.findByText('分类加载失败，请重试。');
    await fireEvent.press(
      view.getByRole('button', { name: '重新加载分类' }),
    );

    await waitFor(() => expect(mockedListCategories).toHaveBeenCalledTimes(2));
    expect(
      view.getByRole('button', { name: '重新加载分类' }),
    ).toBeTruthy();
  });
});
