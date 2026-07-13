import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Alert,
  Platform,
  StyleSheet,
} from 'react-native';

import {
  createNote,
  deleteNote,
  getNote,
  updateNote,
} from '@/db/repository';
import type { Note } from '@/db/types';
import NoteEditorScreen from '@/app/note/[id]';
import { getNoteEditorKeyboardBehavior } from '../NoteEditor';

jest.mock('@/db/repository', () => ({
  createNote: jest.fn(),
  deleteNote: jest.fn(),
  getNote: jest.fn(),
  updateNote: jest.fn(),
}));

const mockedCreateNote = jest.mocked(createNote);
const mockedDeleteNote = jest.mocked(deleteNote);
const mockedGetNote = jest.mocked(getNote);
const mockedUpdateNote = jest.mocked(updateNote);
const mockedRouterReplace = jest.mocked(router.replace);
const mockedUseLocalSearchParams = jest.mocked(useLocalSearchParams);
const originalPlatformOS = Platform.OS;

const existingNote: Note = {
  id: 7,
  categoryId: 2,
  title: '课程安排',
  content: '周三提交统计学作业',
  createdAt: new Date(2026, 6, 10, 9, 0).getTime(),
  updatedAt: new Date(2026, 6, 11, 14, 30).getTime(),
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

describe('NoteEditorScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedRouterReplace.mockReset();
    mockedUseLocalSearchParams.mockReturnValue({ id: '7' });
    mockedGetNote.mockResolvedValue(existingNote);
    mockedUpdateNote.mockResolvedValue(existingNote);
    mockedDeleteNote.mockResolvedValue();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: originalPlatformOS,
    });
  });

  it('loads an existing note from the route and shows its timestamps', async () => {
    const view = await render(<NoteEditorScreen />);

    const titleInput = await view.findByLabelText('笔记标题');
    expect(titleInput.props.value).toBe(existingNote.title);
    expect(view.getByLabelText('笔记正文').props.value).toBe(
      existingNote.content,
    );
    expect(mockedGetNote).toHaveBeenCalledWith(existingNote.id);
    expect(view.getByText(/创建于 2026/)).toBeTruthy();
    expect(view.getByText(/修改于 2026/)).toBeTruthy();

    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    expect(mockedUpdateNote).not.toHaveBeenCalled();

    await fireEvent.press(
      view.getByRole('button', { name: '保存笔记' }),
    );
    expect(mockedUpdateNote).not.toHaveBeenCalled();
  });

  it.each([
    ['ios', 'padding'],
    ['android', 'height'],
  ] as const)(
    'uses %s keyboard avoidance without a guessed vertical offset',
    async (platform, behavior) => {
      Object.defineProperty(Platform, 'OS', {
        configurable: true,
        value: platform,
      });
      mockedUseLocalSearchParams.mockReturnValue({
        categoryId: '2',
        id: 'new',
      });
      const view = await render(<NoteEditorScreen />);

      const keyboardAvoiding = view.getByTestId(
        'note-editor-keyboard-avoiding',
      );
      expect(getNoteEditorKeyboardBehavior(platform)).toBe(behavior);
      expect(keyboardAvoiding.props.keyboardVerticalOffset).toBeUndefined();
    },
  );

  it('keeps the editor body scrollable and metadata inside the bottom safe area', async () => {
    mockedUseLocalSearchParams.mockReturnValue({
      categoryId: '2',
      id: 'new',
    });
    const view = await render(<NoteEditorScreen />);

    const bottomSafeArea = view.container.queryAll(
      (instance) => Array.isArray(instance.props.edges),
    )[0];
    const contentInput = view.getByLabelText('笔记正文');
    const keyboardAvoiding = view.getByTestId(
      'note-editor-keyboard-avoiding',
    );
    const metadata = view.getByText('新笔记将在点击保存后写入本机');

    expect(bottomSafeArea.props.edges).toEqual(['bottom']);
    expect(contentInput.props.multiline).toBe(true);
    expect(contentInput.props.scrollEnabled).toBe(true);
    expect(StyleSheet.flatten(contentInput.props.style).minHeight).toBe(0);
    expect(metadata.parent?.parent).toBe(keyboardAvoiding);
  });

  it('keeps editor metadata on one truncated line', async () => {
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    for (const metadata of view.getAllByText(/于 2026/)) {
      expect(metadata.props.numberOfLines).toBe(1);
      expect(metadata.props.ellipsizeMode).toBe('tail');
    }
  });

  it('keeps editor action targets at least 44 points high', async () => {
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    const saveButton = view.getByRole('button', { name: '保存笔记' });
    const deleteButton = view.getByRole('button', { name: '删除笔记' });

    expect(StyleSheet.flatten(saveButton.props.style).minHeight).toBe(44);
    expect(StyleSheet.flatten(deleteButton.props.style).minHeight).toBe(44);
  });

  it('auto-saves an edited existing note after 500ms', async () => {
    const updatedNote = {
      ...existingNote,
      title: '课程与作业',
      content: '周四提交统计学作业',
      updatedAt: existingNote.updatedAt + 1000,
    };
    mockedUpdateNote.mockResolvedValue(updatedNote);
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      updatedNote.title,
    );
    await fireEvent.changeText(
      view.getByLabelText('笔记正文'),
      updatedNote.content,
    );

    await act(async () => {
      jest.advanceTimersByTime(499);
    });
    expect(mockedUpdateNote).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(1);
      await Promise.resolve();
    });

    expect(mockedUpdateNote).toHaveBeenCalledWith(existingNote.id, {
        categoryId: existingNote.categoryId,
        title: updatedNote.title,
        content: updatedNote.content,
    });
    expect(await view.findByText('已保存')).toBeTruthy();
  });

  it('submits only one save while the repository request is pending', async () => {
    const request = deferred<Note | null>();
    mockedUpdateNote.mockReturnValue(request.promise);
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      '只提交一次',
    );
    const saveButton = view.getByRole('button', { name: '保存笔记' });
    await fireEvent.press(saveButton);
    await fireEvent.press(saveButton);

    expect(mockedUpdateNote).toHaveBeenCalledTimes(1);

    await act(async () => {
      request.resolve(existingNote);
      await request.promise;
    });
  });

  it('does not overwrite or delete an existing note with a blank draft', async () => {
    mockedUpdateNote.mockResolvedValue(null);
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await fireEvent.changeText(view.getByLabelText('笔记标题'), '   ');
    await fireEvent.changeText(view.getByLabelText('笔记正文'), '\n  ');
    await act(async () => {
      jest.advanceTimersByTime(500);
      await Promise.resolve();
    });
    await fireEvent.press(
      view.getByRole('button', { name: '保存笔记' }),
    );

    expect(
      await view.findByText(
        '空白内容不会覆盖现有笔记，如需删除请使用删除按钮',
      ),
    ).toBeTruthy();
    expect(mockedUpdateNote).not.toHaveBeenCalled();
    expect(mockedDeleteNote).not.toHaveBeenCalled();
    expect(mockedRouterReplace).not.toHaveBeenCalled();
    expect(view.getByLabelText('笔记标题').props.value).toBe('   ');
    expect(view.getByLabelText('笔记正文').props.value).toBe('\n  ');
  });

  it('restarts the debounce and saves only the latest existing draft', async () => {
    const latestNote = {
      ...existingNote,
      title: '最终标题',
      updatedAt: existingNote.updatedAt + 1000,
    };
    mockedUpdateNote.mockResolvedValue(latestNote);
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      '第一版标题',
    );
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      latestNote.title,
    );
    await act(async () => {
      jest.advanceTimersByTime(499);
    });
    expect(mockedUpdateNote).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(1);
      await Promise.resolve();
    });

    expect(mockedUpdateNote).toHaveBeenCalledTimes(1);
    expect(mockedUpdateNote).toHaveBeenCalledWith(existingNote.id, {
      categoryId: existingNote.categoryId,
      title: latestNote.title,
      content: existingNote.content,
    });
  });

  it('does not create a record when a new note is completely blank', async () => {
    mockedUseLocalSearchParams.mockReturnValue({
      categoryId: '2',
      id: 'new',
    });
    mockedCreateNote.mockResolvedValue(null);
    const view = await render(<NoteEditorScreen />);

    await fireEvent.press(
      view.getByRole('button', { name: '保存笔记' }),
    );

    expect(mockedCreateNote).not.toHaveBeenCalled();
    expect(view.getByText('空白笔记无需保存')).toBeTruthy();
    expect(mockedRouterReplace).not.toHaveBeenCalled();
  });

  it('does not create a new note that was edited and then cleared', async () => {
    mockedUseLocalSearchParams.mockReturnValue({
      categoryId: '2',
      id: 'new',
    });
    const view = await render(<NoteEditorScreen />);

    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记正文'),
      '临时内容',
    );
    await fireEvent.changeText(view.getByLabelText('笔记正文'), '  ');
    await act(async () => {
      jest.advanceTimersByTime(500);
      await Promise.resolve();
    });

    expect(mockedCreateNote).not.toHaveBeenCalled();
    expect(view.getByText('空白笔记无需保存')).toBeTruthy();
  });

  it('creates a note with body text and enters the existing-note route', async () => {
    mockedUseLocalSearchParams.mockReturnValue({
      categoryId: '2',
      id: 'new',
    });
    const createdNote = {
      ...existingNote,
      id: 8,
      title: '',
      content: '只写正文也可以保存',
    };
    mockedCreateNote.mockResolvedValue(createdNote);
    const view = await render(<NoteEditorScreen />);

    await fireEvent.changeText(
      view.getByLabelText('笔记正文'),
      createdNote.content,
    );
    await fireEvent.press(
      view.getByRole('button', { name: '保存笔记' }),
    );

    await waitFor(() =>
      expect(mockedCreateNote).toHaveBeenCalledWith({
        categoryId: 2,
        title: '',
        content: createdNote.content,
      }),
    );
    expect(mockedRouterReplace).toHaveBeenCalledWith({
      pathname: '/note/[id]',
      params: { id: '8' },
    });
    expect(
      await view.findByRole('button', { name: '删除笔记' }),
    ).toBeTruthy();
  });

  it('auto-saves a non-blank new note after 500ms', async () => {
    mockedUseLocalSearchParams.mockReturnValue({
      categoryId: '2',
      id: 'new',
    });
    const createdNote = {
      ...existingNote,
      id: 8,
      title: '',
      content: '自动保存的新笔记',
    };
    mockedCreateNote.mockResolvedValue(createdNote);
    const view = await render(<NoteEditorScreen />);

    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记正文'),
      createdNote.content,
    );
    await act(async () => {
      jest.advanceTimersByTime(500);
      await Promise.resolve();
    });

    expect(mockedCreateNote).toHaveBeenCalledTimes(1);
    expect(mockedCreateNote).toHaveBeenCalledWith({
      categoryId: 2,
      title: '',
      content: createdNote.content,
    });
    expect(mockedRouterReplace).toHaveBeenCalledWith({
      pathname: '/note/[id]',
      params: { id: '8' },
    });
  });

  it('updates instead of creating again after an automatic creation', async () => {
    mockedUseLocalSearchParams.mockReturnValue({
      categoryId: '2',
      id: 'new',
    });
    const createdNote = {
      ...existingNote,
      id: 8,
      title: '',
      content: '第一版正文',
      createdAt: new Date(2026, 6, 12, 9, 0).getTime(),
      updatedAt: new Date(2026, 6, 12, 9, 0).getTime(),
    };
    const updatedNote = {
      ...createdNote,
      content: '第二版正文',
      updatedAt: new Date(2026, 6, 13, 10, 30).getTime(),
    };
    mockedCreateNote.mockResolvedValue(createdNote);
    mockedUpdateNote.mockResolvedValue(updatedNote);
    const view = await render(<NoteEditorScreen />);

    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记正文'),
      createdNote.content,
    );
    await act(async () => {
      jest.advanceTimersByTime(500);
      await Promise.resolve();
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记正文'),
      updatedNote.content,
    );
    await act(async () => {
      jest.advanceTimersByTime(500);
      await Promise.resolve();
    });

    expect(mockedCreateNote).toHaveBeenCalledTimes(1);
    expect(mockedUpdateNote).toHaveBeenCalledWith(createdNote.id, {
      categoryId: createdNote.categoryId,
      title: createdNote.title,
      content: updatedNote.content,
    });
    expect(view.getByText(/创建于 2026\/7\/12/)).toBeTruthy();
    expect(view.getByText(/修改于 2026\/7\/13/)).toBeTruthy();
  });

  it('updates the latest draft after an in-flight automatic creation', async () => {
    mockedUseLocalSearchParams.mockReturnValue({
      categoryId: '2',
      id: 'new',
    });
    const createRequest = deferred<Note | null>();
    const createdNote = {
      ...existingNote,
      id: 8,
      title: '',
      content: '创建中的第一版',
    };
    const updatedNote = {
      ...createdNote,
      content: '创建中的最新版',
      updatedAt: createdNote.updatedAt + 1000,
    };
    mockedCreateNote.mockReturnValue(createRequest.promise);
    mockedUpdateNote.mockResolvedValue(updatedNote);
    const view = await render(<NoteEditorScreen />);

    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记正文'),
      createdNote.content,
    );
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记正文'),
      updatedNote.content,
    );
    await act(async () => {
      jest.advanceTimersByTime(500);
    });

    expect(mockedCreateNote).toHaveBeenCalledTimes(1);
    expect(mockedUpdateNote).not.toHaveBeenCalled();

    await act(async () => {
      createRequest.resolve(createdNote);
      await createRequest.promise;
      await Promise.resolve();
    });

    expect(mockedCreateNote).toHaveBeenCalledTimes(1);
    expect(mockedUpdateNote).toHaveBeenCalledWith(createdNote.id, {
      categoryId: createdNote.categoryId,
      title: createdNote.title,
      content: updatedNote.content,
    });
  });

  it('updates the latest in-flight draft before replacing the new-note route', async () => {
    mockedUseLocalSearchParams.mockReturnValue({
      categoryId: '2',
      id: 'new',
    });
    const createRequest = deferred<Note | null>();
    const updateRequest = deferred<Note | null>();
    const createdNote = {
      ...existingNote,
      id: 8,
      title: '',
      content: '创建中的第一版',
    };
    const updatedNote = {
      ...createdNote,
      content: '创建中的第三版',
      updatedAt: createdNote.updatedAt + 1000,
    };
    mockedCreateNote.mockReturnValue(createRequest.promise);
    mockedUpdateNote.mockReturnValue(updateRequest.promise);
    const view = await render(<NoteEditorScreen />);

    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记正文'),
      createdNote.content,
    );
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记正文'),
      '创建中的第二版',
    );
    await fireEvent.changeText(
      view.getByLabelText('笔记正文'),
      updatedNote.content,
    );
    await act(async () => {
      jest.advanceTimersByTime(500);
    });

    await act(async () => {
      createRequest.resolve(createdNote);
      await createRequest.promise;
      await Promise.resolve();
    });

    expect(mockedCreateNote).toHaveBeenCalledTimes(1);
    expect(mockedUpdateNote).toHaveBeenCalledWith(createdNote.id, {
      categoryId: createdNote.categoryId,
      title: createdNote.title,
      content: updatedNote.content,
    });
    expect(mockedRouterReplace).not.toHaveBeenCalled();

    await act(async () => {
      updateRequest.resolve(updatedNote);
      await updateRequest.promise;
      await Promise.resolve();
    });

    expect(mockedCreateNote).toHaveBeenCalledTimes(1);
    expect(mockedRouterReplace).toHaveBeenCalledTimes(1);
    expect(mockedCreateNote.mock.invocationCallOrder[0]).toBeLessThan(
      mockedUpdateNote.mock.invocationCallOrder[0],
    );
    expect(mockedUpdateNote.mock.invocationCallOrder[0]).toBeLessThan(
      mockedRouterReplace.mock.invocationCallOrder[0],
    );
  });

  it('does not allow a new note without a valid category', async () => {
    mockedUseLocalSearchParams.mockReturnValue({ id: 'new' });
    const view = await render(<NoteEditorScreen />);

    expect(
      await view.findByText('无法新建笔记，请返回选择分类。'),
    ).toBeTruthy();
    const saveButton = view.getByRole('button', { name: '保存笔记' });
    expect(saveButton.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(saveButton);
    expect(mockedCreateNote).not.toHaveBeenCalled();
  });

  it('accepts a valid note id from a string array', async () => {
    mockedUseLocalSearchParams.mockReturnValue({ id: ['7', '8'] });
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    expect(mockedGetNote).toHaveBeenCalledWith(7);
  });

  it.each([
    { id: [] as string[] },
    { id: [''] },
  ])('rejects an empty route id array %#', async ({ id }) => {
    mockedUseLocalSearchParams.mockReturnValue({ id });
    const view = await render(<NoteEditorScreen />);

    expect(
      await view.findByText('笔记地址无效，请返回重试。'),
    ).toBeTruthy();
    expect(mockedGetNote).not.toHaveBeenCalled();
  });

  it.each([
    '1e2',
    '0x10',
    ' 7 ',
    '0',
    '-1',
    '01',
    '7.0',
    '9007199254740992',
  ])('rejects non-canonical route id "%s"', async (id) => {
    mockedUseLocalSearchParams.mockReturnValue({ id });
    const view = await render(<NoteEditorScreen />);

    expect(
      await view.findByText('笔记地址无效，请返回重试。'),
    ).toBeTruthy();
    expect(mockedGetNote).not.toHaveBeenCalled();
  });

  it('cancels deletion without calling the repository', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation();
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    await fireEvent.press(
      view.getByRole('button', { name: '删除笔记' }),
    );
    const buttons = alertSpy.mock.calls[0]?.[2];
    const cancelButton = buttons?.find((button) => button.style === 'cancel');

    await act(async () => cancelButton?.onPress?.());
    expect(mockedDeleteNote).not.toHaveBeenCalled();
  });

  it('deletes an existing note after confirmation and returns home', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation();
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    await fireEvent.press(
      view.getByRole('button', { name: '删除笔记' }),
    );
    const buttons = alertSpy.mock.calls[0]?.[2];
    const confirmButton = buttons?.find(
      (button) => button.style === 'destructive',
    );
    await act(async () => confirmButton?.onPress?.());

    await waitFor(() =>
      expect(mockedDeleteNote).toHaveBeenCalledWith(existingNote.id),
    );
    expect(mockedRouterReplace).toHaveBeenCalledWith('/');
  });

  it('cancels a pending auto-save when deletion starts', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation();
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      '删除前不应保存',
    );
    await fireEvent.press(
      view.getByRole('button', { name: '删除笔记' }),
    );
    const confirmButton = alertSpy.mock.calls[0]?.[2]?.find(
      (button) => button.style === 'destructive',
    );
    await act(async () => {
      confirmButton?.onPress?.();
      await Promise.resolve();
      jest.advanceTimersByTime(600);
    });

    expect(mockedDeleteNote).toHaveBeenCalledWith(existingNote.id);
    expect(mockedUpdateNote).not.toHaveBeenCalled();
  });

  it('flushes the current draft on unmount after deletion fails', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation();
    mockedDeleteNote.mockRejectedValue(new Error('delete failed'));
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    const currentTitle = '删除失败后仍需保存';
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      currentTitle,
    );
    await fireEvent.press(
      view.getByRole('button', { name: '删除笔记' }),
    );
    const confirmButton = alertSpy.mock.calls[0]?.[2]?.find(
      (button) => button.style === 'destructive',
    );
    await act(async () => {
      confirmButton?.onPress?.();
      await Promise.resolve();
    });
    await view.findByText('删除失败，请重试。');

    await view.unmount();
    await act(async () => {
      await Promise.resolve();
    });

    expect(mockedUpdateNote).toHaveBeenCalledWith(existingNote.id, {
      categoryId: existingNote.categoryId,
      title: currentTitle,
      content: existingNote.content,
    });
  });

  it('flushes the current draft when an unmounted deletion fails', async () => {
    const deleteRequest = deferred<void>();
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation();
    mockedDeleteNote.mockReturnValue(deleteRequest.promise);
    mockedUpdateNote
      .mockRejectedValueOnce(new Error('first update failed'))
      .mockRejectedValueOnce(new Error('second update failed'))
      .mockResolvedValueOnce({
        ...existingNote,
        title: '卸载后的删除失败仍需保存',
        updatedAt: existingNote.updatedAt + 1000,
      });
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    const currentTitle = '卸载后的删除失败仍需保存';
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      currentTitle,
    );
    await fireEvent.press(
      view.getByRole('button', { name: '删除笔记' }),
    );
    const confirmButton = alertSpy.mock.calls[0]?.[2]?.find(
      (button) => button.style === 'destructive',
    );
    await act(async () => {
      confirmButton?.onPress?.();
      await Promise.resolve();
    });
    await waitFor(() => expect(mockedDeleteNote).toHaveBeenCalledTimes(1));

    await view.unmount();
    const consoleErrorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation();
    await act(async () => {
      deleteRequest.reject(new Error('database is locked'));
      await deleteRequest.promise.catch(() => undefined);
    });

    expect(mockedUpdateNote).toHaveBeenCalledWith(existingNote.id, {
      categoryId: existingNote.categoryId,
      title: currentTitle,
      content: existingNote.content,
    });
    expect(mockedUpdateNote).toHaveBeenCalledTimes(3);
    expect(mockedRouterReplace).not.toHaveBeenCalled();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('submits only one deletion when confirmation is repeated', async () => {
    const request = deferred<void>();
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation();
    mockedDeleteNote.mockReturnValue(request.promise);
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    await fireEvent.press(
      view.getByRole('button', { name: '删除笔记' }),
    );
    const confirmButton = alertSpy.mock.calls[0]?.[2]?.find(
      (button) => button.style === 'destructive',
    );
    await act(async () => {
      confirmButton?.onPress?.();
      confirmButton?.onPress?.();
      await Promise.resolve();
    });

    expect(mockedDeleteNote).toHaveBeenCalledTimes(1);

    await act(async () => {
      request.resolve();
      await request.promise;
    });
  });

  it('does not delete while a save request is pending', async () => {
    const saveRequest = deferred<Note | null>();
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation();
    mockedUpdateNote.mockReturnValue(saveRequest.promise);
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      '保存请求进行中',
    );
    await fireEvent.press(
      view.getByRole('button', { name: '删除笔记' }),
    );
    const confirmButton = alertSpy.mock.calls[0]?.[2]?.find(
      (button) => button.style === 'destructive',
    );
    await fireEvent.press(
      view.getByRole('button', { name: '保存笔记' }),
    );
    await waitFor(() => expect(mockedUpdateNote).toHaveBeenCalledTimes(1));
    await act(async () => {
      confirmButton?.onPress?.();
      await Promise.resolve();
    });

    expect(mockedDeleteNote).not.toHaveBeenCalled();

    await act(async () => {
      saveRequest.resolve(existingNote);
      await saveRequest.promise;
    });
  });

  it('does not save while a delete request is pending', async () => {
    const deleteRequest = deferred<void>();
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation();
    mockedDeleteNote.mockReturnValue(deleteRequest.promise);
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    const saveButton = view.getByRole('button', { name: '保存笔记' });
    await fireEvent.press(
      view.getByRole('button', { name: '删除笔记' }),
    );
    const confirmButton = alertSpy.mock.calls[0]?.[2]?.find(
      (button) => button.style === 'destructive',
    );
    await act(async () => {
      confirmButton?.onPress?.();
      await Promise.resolve();
    });
    await fireEvent.press(saveButton);
    await waitFor(() => expect(mockedDeleteNote).toHaveBeenCalledTimes(1));

    expect(mockedUpdateNote).not.toHaveBeenCalled();

    await act(async () => {
      deleteRequest.resolve();
      await deleteRequest.promise;
    });
  });

  it('marks the delete action disabled while another request is pending', async () => {
    const saveRequest = deferred<Note | null>();
    mockedUpdateNote.mockReturnValue(saveRequest.promise);
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      '保存时禁用删除',
    );
    await fireEvent.press(
      view.getByRole('button', { name: '保存笔记' }),
    );

    await waitFor(() =>
      expect(
        view.getByRole('button', { name: '删除笔记' }).props
          .accessibilityState.disabled,
      ).toBe(true),
    );

    await act(async () => {
      saveRequest.resolve(existingNote);
      await saveRequest.promise;
    });
  });

  it('keeps editing enabled during a save and follows it with the latest draft', async () => {
    const firstSave = deferred<Note | null>();
    const firstDraft = {
      ...existingNote,
      title: '保存中的第一版',
      updatedAt: existingNote.updatedAt + 1000,
    };
    const latestDraft = {
      ...firstDraft,
      title: '保存中的最新版',
      updatedAt: existingNote.updatedAt + 2000,
    };
    mockedUpdateNote
      .mockReturnValueOnce(firstSave.promise)
      .mockResolvedValueOnce(latestDraft);
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      firstDraft.title,
    );
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(view.getByLabelText('笔记标题').props.editable).toBe(true);

    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      latestDraft.title,
    );
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(mockedUpdateNote).toHaveBeenCalledTimes(1);

    await act(async () => {
      firstSave.resolve(firstDraft);
      await firstSave.promise;
      await Promise.resolve();
    });

    expect(mockedUpdateNote).toHaveBeenCalledTimes(2);
    expect(mockedUpdateNote).toHaveBeenLastCalledWith(existingNote.id, {
      categoryId: existingNote.categoryId,
      title: latestDraft.title,
      content: existingNote.content,
    });
    expect(view.getByLabelText('笔记标题').props.value).toBe(
      latestDraft.title,
    );
  });

  it('serializes a manual save with the pending automatic save', async () => {
    const request = deferred<Note | null>();
    const savedNote = {
      ...existingNote,
      title: '手动先保存',
      updatedAt: existingNote.updatedAt + 1000,
    };
    mockedUpdateNote.mockReturnValue(request.promise);
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      savedNote.title,
    );
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    await fireEvent.press(
      view.getByRole('button', { name: '保存笔记' }),
    );
    await act(async () => {
      jest.advanceTimersByTime(500);
    });

    expect(mockedUpdateNote).toHaveBeenCalledTimes(1);

    await act(async () => {
      request.resolve(savedNote);
      await request.promise;
    });
  });

  it('flushes an unsaved existing draft when the editor unmounts', async () => {
    const updatedNote = {
      ...existingNote,
      title: '离开页面前保存',
      updatedAt: existingNote.updatedAt + 1000,
    };
    mockedUpdateNote.mockResolvedValue(updatedNote);
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      updatedNote.title,
    );
    await view.unmount();
    await act(async () => {
      await Promise.resolve();
    });

    expect(mockedUpdateNote).toHaveBeenCalledWith(existingNote.id, {
      categoryId: existingNote.categoryId,
      title: updatedNote.title,
      content: existingNote.content,
    });
    expect(mockedRouterReplace).not.toHaveBeenCalled();
  });

  it('flushes an unsaved new draft on unmount without navigating', async () => {
    mockedUseLocalSearchParams.mockReturnValue({
      categoryId: '2',
      id: 'new',
    });
    const createdNote = {
      ...existingNote,
      id: 8,
      title: '',
      content: '离开前的新笔记',
    };
    mockedCreateNote.mockResolvedValue(createdNote);
    const view = await render(<NoteEditorScreen />);

    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记正文'),
      createdNote.content,
    );
    await view.unmount();
    await act(async () => {
      await Promise.resolve();
    });

    expect(mockedCreateNote).toHaveBeenCalledWith({
      categoryId: 2,
      title: '',
      content: createdNote.content,
    });
    expect(mockedCreateNote).toHaveBeenCalledTimes(1);
    expect(mockedRouterReplace).not.toHaveBeenCalled();
  });

  it.each(['resolve', 'reject'] as const)(
    'does not navigate or warn after an unmounted save request %s',
    async (outcome) => {
      const request = deferred<Note | null>();
      mockedUseLocalSearchParams.mockReturnValue({
        categoryId: '2',
        id: 'new',
      });
      mockedCreateNote.mockReturnValue(request.promise);
      const view = await render(<NoteEditorScreen />);

      await fireEvent.changeText(
        view.getByLabelText('笔记正文'),
        '卸载前的草稿',
      );
      await fireEvent.press(
        view.getByRole('button', { name: '保存笔记' }),
      );
      await waitFor(() => expect(mockedCreateNote).toHaveBeenCalledTimes(1));

      await view.unmount();
      const consoleErrorSpy = jest
        .spyOn(console, 'error')
        .mockImplementation();
      await act(async () => {
        if (outcome === 'resolve') {
          request.resolve({ ...existingNote, id: 8 });
        } else {
          request.reject(new Error('database is locked'));
        }
        await request.promise.catch(() => undefined);
      });

      expect(mockedRouterReplace).not.toHaveBeenCalled();
      expect(consoleErrorSpy).not.toHaveBeenCalled();
    },
  );

  it.each(['resolve', 'reject'] as const)(
    'does not navigate or warn after an unmounted delete request %s',
    async (outcome) => {
      const request = deferred<void>();
      const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation();
      mockedDeleteNote.mockReturnValue(request.promise);
      const view = await render(<NoteEditorScreen />);

      await view.findByDisplayValue(existingNote.title);
      await fireEvent.press(
        view.getByRole('button', { name: '删除笔记' }),
      );
      const confirmButton = alertSpy.mock.calls[0]?.[2]?.find(
        (button) => button.style === 'destructive',
      );
      await act(async () => {
        confirmButton?.onPress?.();
        await Promise.resolve();
      });
      await waitFor(() => expect(mockedDeleteNote).toHaveBeenCalledTimes(1));

      await view.unmount();
      const consoleErrorSpy = jest
        .spyOn(console, 'error')
        .mockImplementation();
      await act(async () => {
        if (outcome === 'resolve') {
          request.resolve();
        } else {
          request.reject(new Error('database is locked'));
        }
        await request.promise.catch(() => undefined);
      });

      expect(mockedRouterReplace).not.toHaveBeenCalled();
      expect(consoleErrorSpy).not.toHaveBeenCalled();
    },
  );

  it('shows a friendly message when loading fails', async () => {
    mockedGetNote.mockRejectedValue(new Error('database is locked'));
    const view = await render(<NoteEditorScreen />);

    expect(
      await view.findByText('笔记加载失败，请返回重试。'),
    ).toBeTruthy();
    expect(view.queryByText('database is locked')).toBeNull();
  });

  it('keeps the draft and hides technical details when saving fails', async () => {
    mockedUpdateNote.mockRejectedValue(new Error('disk I/O error'));
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      '不能丢失的草稿',
    );
    await fireEvent.press(
      view.getByRole('button', { name: '保存笔记' }),
    );

    expect(
      await view.findByText('保存失败，请重试，当前内容不会丢失。'),
    ).toBeTruthy();
    expect(view.getByLabelText('笔记标题').props.value).toBe(
      '不能丢失的草稿',
    );
    expect(view.queryByText('disk I/O error')).toBeNull();
  });

  it('clears a recoverable error when the user edits the draft', async () => {
    mockedUpdateNote.mockRejectedValue(new Error('disk I/O error'));
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      '第一次保存失败',
    );
    await fireEvent.press(
      view.getByRole('button', { name: '保存笔记' }),
    );
    await view.findByText(
      '保存失败，请重试，当前内容不会丢失。',
    );

    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      '继续修改',
    );

    expect(
      view.queryByText('保存失败，请重试，当前内容不会丢失。'),
    ).toBeNull();
  });

  it('retries the latest draft after a failed save and another edit', async () => {
    const recoveredNote = {
      ...existingNote,
      title: '失败后继续修改',
      updatedAt: existingNote.updatedAt + 1000,
    };
    mockedUpdateNote
      .mockRejectedValueOnce(new Error('disk I/O error'))
      .mockResolvedValueOnce(recoveredNote);
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      '第一次会失败',
    );
    await act(async () => {
      jest.advanceTimersByTime(500);
      await Promise.resolve();
    });
    expect(
      await view.findByText('保存失败，请重试，当前内容不会丢失。'),
    ).toBeTruthy();

    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      recoveredNote.title,
    );
    await act(async () => {
      jest.advanceTimersByTime(500);
      await Promise.resolve();
    });

    expect(mockedUpdateNote).toHaveBeenCalledTimes(2);
    expect(mockedUpdateNote).toHaveBeenLastCalledWith(existingNote.id, {
      categoryId: existingNote.categoryId,
      title: recoveredNote.title,
      content: existingNote.content,
    });
    expect(view.getByLabelText('笔记标题').props.value).toBe(
      recoveredNote.title,
    );
  });

  it('reports navigation failure separately after a successful creation', async () => {
    mockedUseLocalSearchParams.mockReturnValue({
      categoryId: '2',
      id: 'new',
    });
    mockedCreateNote.mockResolvedValue({ ...existingNote, id: 8 });
    mockedRouterReplace.mockImplementationOnce(() => {
      throw new Error('navigation unavailable');
    });
    const view = await render(<NoteEditorScreen />);

    await fireEvent.changeText(
      view.getByLabelText('笔记正文'),
      '需要保存的正文',
    );
    await fireEvent.press(
      view.getByRole('button', { name: '保存笔记' }),
    );

    expect(
      await view.findByText('笔记已保存，但页面跳转失败，请手动返回。'),
    ).toBeTruthy();
    expect(
      view.queryByText('保存失败，请重试，当前内容不会丢失。'),
    ).toBeNull();
  });

  it('shows a friendly message and stays on the page when deletion fails', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation();
    mockedDeleteNote.mockRejectedValue(new Error('database is locked'));
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    await fireEvent.press(
      view.getByRole('button', { name: '删除笔记' }),
    );
    const buttons = alertSpy.mock.calls[0]?.[2];
    const confirmButton = buttons?.find(
      (button) => button.style === 'destructive',
    );
    await act(async () => confirmButton?.onPress?.());

    expect(await view.findByText('删除失败，请重试。')).toBeTruthy();
    expect(view.queryByText('database is locked')).toBeNull();
    expect(mockedRouterReplace).not.toHaveBeenCalled();
  });

  it('reports navigation failure separately after a successful deletion', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation();
    mockedRouterReplace.mockImplementationOnce(() => {
      throw new Error('navigation unavailable');
    });
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    await fireEvent.press(
      view.getByRole('button', { name: '删除笔记' }),
    );
    const confirmButton = alertSpy.mock.calls[0]?.[2]?.find(
      (button) => button.style === 'destructive',
    );
    await act(async () => confirmButton?.onPress?.());

    expect(
      await view.findByText('笔记已删除，但返回列表失败，请手动返回。'),
    ).toBeTruthy();
    expect(view.queryByText('删除失败，请重试。')).toBeNull();
    expect(view.getByLabelText('笔记标题').props.editable).toBe(false);
    expect(view.getByLabelText('笔记正文').props.editable).toBe(false);
    expect(
      view.getByRole('button', { name: '保存笔记' }).props
        .accessibilityState.disabled,
    ).toBe(true);
    expect(
      view.queryByRole('button', { name: '删除笔记' }),
    ).toBeNull();

    await fireEvent.press(
      view.getByRole('button', { name: '保存笔记' }),
    );
    await act(async () => confirmButton?.onPress?.());
    expect(mockedUpdateNote).not.toHaveBeenCalled();
    expect(mockedDeleteNote).toHaveBeenCalledTimes(1);
  });

  it('keeps an existing note on screen when update unexpectedly returns null', async () => {
    mockedUpdateNote.mockResolvedValue(null);
    const view = await render(<NoteEditorScreen />);

    await view.findByDisplayValue(existingNote.title);
    await fireEvent.changeText(
      view.getByLabelText('笔记标题'),
      '仍需保留的草稿',
    );
    await fireEvent.press(
      view.getByRole('button', { name: '保存笔记' }),
    );

    expect(
      await view.findByText('保存失败，请重试，当前内容不会丢失。'),
    ).toBeTruthy();
    expect(mockedRouterReplace).not.toHaveBeenCalled();
    expect(view.getByLabelText('笔记标题').props.value).toBe(
      '仍需保留的草稿',
    );
    expect(
      view.getByRole('button', { name: '删除笔记' }),
    ).toBeTruthy();
  });
});
