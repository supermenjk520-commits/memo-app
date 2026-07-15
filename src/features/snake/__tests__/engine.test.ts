import {
  advanceGame,
  createInitialGame,
  getTickDelay,
  queueDirection,
} from '../engine';

function createRunningGame(random: () => number = () => 0) {
  return {
    ...createInitialGame(random),
    phase: 'running' as const,
  };
}

describe('snake engine', () => {
  it('creates a centered three-cell snake with food on a free cell', () => {
    const state = createInitialGame(() => 0);

    expect(state).toEqual(
      expect.objectContaining({
        direction: 'right',
        nextDirection: 'right',
        phase: 'idle',
        score: 0,
        snake: [
          { x: 10, y: 10 },
          { x: 9, y: 10 },
          { x: 8, y: 10 },
        ],
      }),
    );
    expect(state.snake).not.toContainEqual(state.food);
  });

  it('moves one cell in the current direction and removes the tail', () => {
    const state = createRunningGame();

    const next = advanceGame(state, () => 0);

    expect(next.snake).toEqual([
      { x: 11, y: 10 },
      { x: 10, y: 10 },
      { x: 9, y: 10 },
    ]);
    expect(next.score).toBe(0);
    expect(next.phase).toBe('running');
  });

  it('queues one valid turn and rejects reverse or additional turns', () => {
    const state = createRunningGame();

    expect(queueDirection(state, 'left').nextDirection).toBe('right');

    const queued = queueDirection(state, 'up');
    expect(queued.nextDirection).toBe('up');
    expect(queueDirection(queued, 'left').nextDirection).toBe('up');

    const next = advanceGame(queued, () => 0);
    expect(next.direction).toBe('up');
    expect(next.nextDirection).toBe('up');
    expect(next.snake[0]).toEqual({ x: 10, y: 9 });
  });

  it('grows, scores and creates new food after eating', () => {
    const state = {
      ...createRunningGame(),
      food: { x: 11, y: 10 },
    };

    const next = advanceGame(state, () => 0);

    expect(next.snake).toHaveLength(4);
    expect(next.snake[0]).toEqual({ x: 11, y: 10 });
    expect(next.score).toBe(1);
    expect(next.snake).not.toContainEqual(next.food);
  });

  it('ends the game when the snake hits a wall', () => {
    const state = {
      ...createRunningGame(),
      snake: [
        { x: 19, y: 10 },
        { x: 18, y: 10 },
        { x: 17, y: 10 },
      ],
    };

    const next = advanceGame(state, () => 0);

    expect(next.phase).toBe('gameOver');
    expect(next.snake).toEqual(state.snake);
  });

  it('ends the game when the snake hits its body', () => {
    const state = {
      ...createRunningGame(),
      direction: 'left' as const,
      nextDirection: 'left' as const,
      snake: [
        { x: 10, y: 10 },
        { x: 10, y: 11 },
        { x: 9, y: 11 },
        { x: 9, y: 10 },
        { x: 9, y: 9 },
      ],
    };

    expect(advanceGame(state, () => 0).phase).toBe('gameOver');
  });

  it('allows the head to enter the tail cell when the tail moves away', () => {
    const state = {
      ...createRunningGame(),
      direction: 'down' as const,
      nextDirection: 'down' as const,
      food: { x: 0, y: 0 },
      snake: [
        { x: 10, y: 10 },
        { x: 9, y: 10 },
        { x: 9, y: 11 },
        { x: 10, y: 11 },
      ],
    };

    const next = advanceGame(state, () => 0);

    expect(next.phase).toBe('running');
    expect(next.snake[0]).toEqual({ x: 10, y: 11 });
  });

  it('ends after eating the final free cell', () => {
    const food = { x: 19, y: 19 };
    const head = { x: 18, y: 19 };
    const snake = [
      head,
      ...Array.from({ length: 400 }, (_, index) => ({
        x: index % 20,
        y: Math.floor(index / 20),
      })).filter(
        (point) =>
          !(point.x === food.x && point.y === food.y) &&
          !(point.x === head.x && point.y === head.y),
      ),
    ];
    const state = {
      ...createRunningGame(),
      direction: 'right' as const,
      nextDirection: 'right' as const,
      food,
      score: 398,
      snake,
    };

    const next = advanceGame(state, () => 0);

    expect(next.phase).toBe('gameOver');
    expect(next.score).toBe(399);
    expect(next.snake).toHaveLength(400);
  });

  it('does not advance while the game is not running', () => {
    const state = createInitialGame(() => 0);

    expect(advanceGame(state, () => 0)).toBe(state);
  });

  it('accelerates to an 80 millisecond floor', () => {
    expect(getTickDelay(0)).toBe(180);
    expect(getTickDelay(5)).toBe(140);
    expect(getTickDelay(100)).toBe(80);
  });
});
