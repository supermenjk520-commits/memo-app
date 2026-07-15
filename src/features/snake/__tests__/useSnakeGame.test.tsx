import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useFocusEffect } from 'expo-router';
import { AppState, type AppStateStatus } from 'react-native';

import {
  getSnakeHighScore,
  saveSnakeHighScore,
} from '@/db/repository';
import { createInitialGame } from '../engine';
import { useSnakeGame } from '../useSnakeGame';

jest.mock('@/db/repository', () => ({
  getSnakeHighScore: jest.fn(),
  saveSnakeHighScore: jest.fn(),
}));

const mockedGetSnakeHighScore = jest.mocked(getSnakeHighScore);
const mockedSaveSnakeHighScore = jest.mocked(saveSnakeHighScore);
const mockedUseFocusEffect = jest.mocked(useFocusEffect);

let appStateListener: ((state: AppStateStatus) => void) | undefined;
let focusCleanup: void | (() => void);

describe('useSnakeGame', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    appStateListener = undefined;
    focusCleanup = undefined;
    mockedGetSnakeHighScore.mockResolvedValue(0);
    mockedSaveSnakeHighScore.mockResolvedValue(undefined);
    mockedUseFocusEffect.mockImplementation((effect) => {
      focusCleanup = effect();
    });
    jest.spyOn(AppState, 'addEventListener').mockImplementation(
      (_type, listener) => {
        appStateListener = listener;
        return { remove: jest.fn() };
      },
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('loads the saved high score', async () => {
    mockedGetSnakeHighScore.mockResolvedValue(7);

    const hook = await renderHook(() => useSnakeGame({ random: () => 0 }));

    await waitFor(() => expect(hook.result.current.highScore).toBe(7));
  });

  it('starts and advances on the current score interval', async () => {
    const hook = await renderHook(() => useSnakeGame({ random: () => 0 }));
    await waitFor(() => expect(mockedGetSnakeHighScore).toHaveBeenCalled());

    await act(() => hook.result.current.start());
    expect(hook.result.current.game.phase).toBe('running');
    expect(hook.result.current.game.snake[0]).toEqual({ x: 10, y: 10 });

    await act(() => jest.advanceTimersByTime(180));

    expect(hook.result.current.game.snake[0]).toEqual({ x: 11, y: 10 });
  });

  it('applies a queued direction on the next movement', async () => {
    const hook = await renderHook(() => useSnakeGame({ random: () => 0 }));
    await waitFor(() => expect(mockedGetSnakeHighScore).toHaveBeenCalled());

    await act(() => hook.result.current.start());
    await act(() => hook.result.current.changeDirection('down'));
    await act(() => jest.advanceTimersByTime(180));

    expect(hook.result.current.game.snake[0]).toEqual({ x: 10, y: 11 });
  });

  it('pauses without advancing and resumes on demand', async () => {
    const hook = await renderHook(() => useSnakeGame({ random: () => 0 }));
    await waitFor(() => expect(mockedGetSnakeHighScore).toHaveBeenCalled());

    await act(() => hook.result.current.start());
    await act(() => hook.result.current.pause());
    await act(() => jest.advanceTimersByTime(1000));

    expect(hook.result.current.game.phase).toBe('paused');
    expect(hook.result.current.game.snake[0]).toEqual({ x: 10, y: 10 });

    await act(() => hook.result.current.resume());
    await act(() => jest.advanceTimersByTime(180));

    expect(hook.result.current.game.phase).toBe('running');
    expect(hook.result.current.game.snake[0]).toEqual({ x: 11, y: 10 });
  });

  it('restarts with a fresh running game', async () => {
    const hook = await renderHook(() => useSnakeGame({ random: () => 0 }));
    await waitFor(() => expect(mockedGetSnakeHighScore).toHaveBeenCalled());

    await act(() => hook.result.current.start());
    await act(() => jest.advanceTimersByTime(180));
    await act(() => hook.result.current.restart());

    expect(hook.result.current.game.phase).toBe('running');
    expect(hook.result.current.game.score).toBe(0);
    expect(hook.result.current.game.snake[0]).toEqual({ x: 10, y: 10 });
  });

  it('updates and saves a new record when the game ends', async () => {
    const createGame = () => ({
      ...createInitialGame(() => 0),
      food: { x: 0, y: 0 },
      score: 4,
      snake: [
        { x: 19, y: 10 },
        { x: 18, y: 10 },
        { x: 17, y: 10 },
      ],
    });
    const hook = await renderHook(() =>
      useSnakeGame({ createGame, random: () => 0 }),
    );
    await waitFor(() => expect(mockedGetSnakeHighScore).toHaveBeenCalled());

    await act(() => hook.result.current.start());
    await act(() => jest.advanceTimersByTime(148));

    await waitFor(() => expect(hook.result.current.highScore).toBe(4));
    expect(hook.result.current.game.phase).toBe('gameOver');
    expect(mockedSaveSnakeHighScore).toHaveBeenCalledWith(4);
  });

  it('keeps the new record visible when saving fails', async () => {
    mockedSaveSnakeHighScore.mockRejectedValue(new Error('write failed'));
    const createGame = () => ({
      ...createInitialGame(() => 0),
      food: { x: 0, y: 0 },
      score: 2,
      snake: [
        { x: 19, y: 10 },
        { x: 18, y: 10 },
        { x: 17, y: 10 },
      ],
    });
    const hook = await renderHook(() =>
      useSnakeGame({ createGame, random: () => 0 }),
    );
    await waitFor(() => expect(mockedGetSnakeHighScore).toHaveBeenCalled());

    await act(() => hook.result.current.start());
    await act(() => jest.advanceTimersByTime(164));

    await waitFor(() => expect(hook.result.current.highScore).toBe(2));
    expect(hook.result.current.game.phase).toBe('gameOver');
  });

  it('keeps the game usable when score loading fails', async () => {
    mockedGetSnakeHighScore.mockRejectedValue(new Error('read failed'));
    const hook = await renderHook(() => useSnakeGame({ random: () => 0 }));

    await waitFor(() => expect(mockedGetSnakeHighScore).toHaveBeenCalled());
    await act(() => hook.result.current.start());

    expect(hook.result.current.highScore).toBe(0);
    expect(hook.result.current.game.phase).toBe('running');
  });

  it('pauses when the app leaves the active state', async () => {
    const hook = await renderHook(() => useSnakeGame({ random: () => 0 }));
    await waitFor(() => expect(mockedGetSnakeHighScore).toHaveBeenCalled());

    await act(() => hook.result.current.start());
    await act(() => appStateListener?.('background'));

    expect(hook.result.current.game.phase).toBe('paused');
  });

  it('pauses when the screen loses focus', async () => {
    const hook = await renderHook(() => useSnakeGame({ random: () => 0 }));
    await waitFor(() => expect(mockedGetSnakeHighScore).toHaveBeenCalled());

    await act(() => hook.result.current.start());
    await act(() => {
      if (typeof focusCleanup === 'function') {
        focusCleanup();
      }
    });

    expect(hook.result.current.game.phase).toBe('paused');
  });
});
