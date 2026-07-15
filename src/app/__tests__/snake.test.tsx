import {
  fireEvent,
  render,
  within,
} from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { useSnakeGame } from '@/features/snake/useSnakeGame';
import { SnakeBoard } from '@/features/snake/SnakeBoard';
import type {
  GamePhase,
  SnakeState,
} from '@/features/snake/types';
import SnakeScreen from '../snake';

jest.mock('@/features/snake/useSnakeGame', () => ({
  useSnakeGame: jest.fn(),
}));

jest.mock('@/features/snake/SnakeBoard', () => ({
  SnakeBoard: jest.fn(() => null),
}));

const mockedUseSnakeGame = jest.mocked(useSnakeGame);
const mockedSnakeBoard = jest.mocked(SnakeBoard);
const start = jest.fn();
const pause = jest.fn();
const resume = jest.fn();
const restart = jest.fn();
const changeDirection = jest.fn();
const directionLabels = ['向上', '向下', '向左', '向右'] as const;

function expectDirectionPadDisabled(
  view: Awaited<ReturnType<typeof render>>,
) {
  for (const label of directionLabels) {
    expect(
      view.getByRole('button', { name: label }).props.accessibilityState
        .disabled,
    ).toBe(true);
  }
}

function createGame(phase: GamePhase): SnakeState {
  return {
    direction: 'right',
    food: { x: 4, y: 5 },
    nextDirection: 'right',
    phase,
    score: 3,
    snake: [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ],
  };
}

function mockGame(phase: GamePhase) {
  mockedUseSnakeGame.mockReturnValue({
    changeDirection,
    game: createGame(phase),
    highScore: 8,
    pause,
    restart,
    resume,
    start,
  });
}

describe('SnakeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows scores, the board, and starts an idle game', async () => {
    mockGame('idle');
    const view = await render(<SnakeScreen />);

    expect(view.getByText('当前得分')).toBeTruthy();
    expect(view.getByText('3')).toBeTruthy();
    expect(view.getByText('最高分')).toBeTruthy();
    expect(view.getByText('8')).toBeTruthy();
    expect(mockedSnakeBoard.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        game: expect.objectContaining({ phase: 'idle' }),
        onDirectionChange: changeDirection,
      }),
    );
    expectDirectionPadDisabled(view);

    await fireEvent.press(
      view.getByRole('button', { name: '开始游戏' }),
    );
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('keeps the board inside the padded play region', async () => {
    mockGame('idle');
    const view = await render(<SnakeScreen />);

    await fireEvent(
      view.getByTestId('snake-board-region'),
      'layout',
      {
        nativeEvent: {
          layout: { height: 400, width: 375 },
        },
      },
    );

    expect(mockedSnakeBoard.mock.calls.at(-1)?.[0].style).toEqual({
      height: 335,
      width: 335,
    });
  });

  it('pauses a running game and forwards swipe directions', async () => {
    mockGame('running');
    const view = await render(<SnakeScreen />);

    mockedSnakeBoard.mock.calls[0][0].onDirectionChange('up');
    expect(changeDirection).toHaveBeenCalledWith('up');

    for (const label of directionLabels) {
      expect(
        view.getByRole('button', { name: label }).props
          .accessibilityState.disabled,
      ).toBe(false);
    }
    await fireEvent.press(
      view.getByRole('button', { name: '向左' }),
    );
    expect(changeDirection).toHaveBeenLastCalledWith('left');

    await fireEvent.press(view.getByRole('button', { name: '暂停' }));
    expect(pause).toHaveBeenCalledTimes(1);
  });

  it('resumes or restarts a paused game', async () => {
    mockGame('paused');
    const view = await render(<SnakeScreen />);

    expectDirectionPadDisabled(view);
    expect(view.getByText('已暂停')).toBeTruthy();
    await fireEvent.press(
      view.getByRole('button', { name: '继续游戏' }),
    );
    await fireEvent.press(
      view.getByRole('button', { name: '重新开始' }),
    );

    expect(resume).toHaveBeenCalledTimes(1);
    expect(restart).toHaveBeenCalledTimes(1);
  });

  it('shows the final score and starts another game', async () => {
    mockGame('gameOver');
    const view = await render(<SnakeScreen />);

    expectDirectionPadDisabled(view);
    expect(view.getByText('游戏结束')).toBeTruthy();
    expect(view.getByText('本局得分 3')).toBeTruthy();
    await fireEvent.press(
      view.getByRole('button', { name: '再来一局' }),
    );

    expect(restart).toHaveBeenCalledTimes(1);
  });

  it('keeps the game over summary in a horizontal row', async () => {
    mockGame('gameOver');
    const view = await render(<SnakeScreen />);

    const summary = view.getByTestId('snake-game-over-summary');
    const summaryView = within(summary);

    expect(summaryView.getByText('游戏结束')).toBeTruthy();
    expect(summaryView.getByText('本局得分 3')).toBeTruthy();
    expect(StyleSheet.flatten(summary.props.style).flexDirection).toBe(
      'row',
    );
  });

  it('keeps the game over summary inside narrow screens', async () => {
    mockGame('gameOver');
    const view = await render(<SnakeScreen />);

    const summary = view.getByTestId('snake-game-over-summary');
    const summaryView = within(summary);
    const status = summaryView.getByText('游戏结束');
    const finalScore = summaryView.getByText('本局得分 3');

    expect(StyleSheet.flatten(summary.props.style).width).toBe('100%');
    for (const text of [status, finalScore]) {
      expect(text.props.numberOfLines).toBe(1);
      expect(text.props.adjustsFontSizeToFit).toBe(true);
      expect(text.props.minimumFontScale).toBe(0.75);
      expect(StyleSheet.flatten(text.props.style).flexShrink).toBe(1);
    }
  });

  it('announces the game over summary to screen readers', async () => {
    mockGame('gameOver');
    const view = await render(<SnakeScreen />);

    const summary = view.getByTestId('snake-game-over-summary');

    expect(summary.props.accessible).toBe(true);
    expect(summary.props.accessibilityLiveRegion).toBe('polite');
    expect(summary.props.accessibilityLabel).toBe(
      '游戏结束，本局得分 3',
    );
  });
});
