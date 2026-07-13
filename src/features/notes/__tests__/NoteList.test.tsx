import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { Note } from '@/db/types';
import { NoteList } from '../NoteList';

const olderNote: Note = {
  id: 1,
  categoryId: 1,
  title: '',
  content:
    '这是一段很长的正文，用来确认摘要会限制行数，不会把列表项的布局一直向下撑开。',
  createdAt: new Date(2026, 6, 10, 9, 0).getTime(),
  updatedAt: new Date(2026, 6, 11, 9, 30).getTime(),
};

const newerNote: Note = {
  id: 2,
  categoryId: 1,
  title: '采购清单',
  content: '牛奶\n鸡蛋   面包',
  createdAt: new Date(2026, 6, 11, 10, 0).getTime(),
  updatedAt: new Date(2026, 6, 12, 14, 25).getTime(),
};

describe('NoteList', () => {
  it('renders ordered notes with an untitled fallback', async () => {
    const view = await render(
      <NoteList
        error={null}
        isLoading={false}
        notes={[newerNote, olderNote]}
        onOpenNote={jest.fn()}
        onRetry={jest.fn()}
      />,
    );

    const titles = view.getAllByTestId('note-list-item-title');
    expect(titles.map((title) => title.props.children)).toEqual([
      '采购清单',
      '无标题笔记',
    ]);
    for (const title of titles) {
      expect(title.props.numberOfLines).toBe(1);
      expect(title.props.ellipsizeMode).toBe('tail');
    }
  });

  it('shows a normalized summary and local modification time without expanding long text', async () => {
    const view = await render(
      <NoteList
        error={null}
        isLoading={false}
        notes={[olderNote, newerNote]}
        onOpenNote={jest.fn()}
        onRetry={jest.fn()}
      />,
    );

    expect(view.getByText('牛奶 鸡蛋 面包')).toBeTruthy();
    expect(view.getAllByText(/修改于 2026/)).toHaveLength(2);

    const longSummary = view.getByText(olderNote.content);
    expect(longSummary.props.numberOfLines).toBe(2);
    expect(longSummary.props.ellipsizeMode).toBe('tail');
    const time = view.getAllByText(/修改于 2026/)[0];
    expect(time.props.numberOfLines).toBe(1);
    expect(time.props.ellipsizeMode).toBe('tail');
  });

  it('coordinates list and empty-state bottom spacing with the FAB and safe area', async () => {
    const bottomInset = 34;
    const listView = await render(
      <NoteList
        bottomInset={bottomInset}
        error={null}
        isLoading={false}
        notes={[newerNote]}
        onOpenNote={jest.fn()}
        onRetry={jest.fn()}
      />,
    );
    const list = listView.container.queryAll(
      (instance) =>
        Array.isArray(instance.props.data) &&
        typeof instance.props.renderItem === 'function',
    )[0];

    expect(
      StyleSheet.flatten(list.props.contentContainerStyle).paddingBottom,
    ).toBe(130);

    const emptyView = await render(
      <NoteList
        bottomInset={bottomInset}
        error={null}
        isLoading={false}
        notes={[]}
        onOpenNote={jest.fn()}
        onRetry={jest.fn()}
      />,
    );
    const emptyState = emptyView.getByText('还没有笔记').parent;

    expect(StyleSheet.flatten(emptyState?.props.style).paddingBottom).toBe(130);
  });

  it('opens the selected note', async () => {
    const onOpenNote = jest.fn();
    const view = await render(
      <NoteList
        error={null}
        isLoading={false}
        notes={[newerNote]}
        onOpenNote={onOpenNote}
        onRetry={jest.fn()}
      />,
    );

    fireEvent.press(
      view.getByRole('button', { name: '打开笔记 采购清单' }),
    );

    expect(onOpenNote).toHaveBeenCalledWith(newerNote.id);
  });

  it('shows a friendly load error and retry action', async () => {
    const onRetry = jest.fn();
    const view = await render(
      <NoteList
        error="笔记加载失败，请重试。"
        isLoading={false}
        notes={[]}
        onOpenNote={jest.fn()}
        onRetry={onRetry}
      />,
    );

    expect(view.queryByText('database is locked')).toBeNull();
    fireEvent.press(
      view.getByRole('button', { name: '重新加载笔记' }),
    );
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('keeps existing notes visible when a background refresh fails', async () => {
    const view = await render(
      <NoteList
        error="笔记加载失败，请重试。"
        isLoading={false}
        notes={[newerNote]}
        onOpenNote={jest.fn()}
        onRetry={jest.fn()}
      />,
    );

    expect(view.getByText(newerNote.title)).toBeTruthy();
    expect(view.getByText('笔记加载失败，请重试。')).toBeTruthy();
  });
});
