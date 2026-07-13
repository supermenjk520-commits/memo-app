import {
  BOARD_SIZE,
  type Direction,
  type Point,
  type SnakeState,
} from './types';

const INITIAL_TICK_DELAY = 180;
const MINIMUM_TICK_DELAY = 80;
const TICK_ACCELERATION = 8;

const directionOffsets: Record<Direction, Point> = {
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
};

const oppositeDirections: Record<Direction, Direction> = {
  down: 'up',
  left: 'right',
  right: 'left',
  up: 'down',
};

function pointKey(point: Point) {
  return `${point.x}:${point.y}`;
}

function createFood(snake: Point[], random: () => number) {
  const occupied = new Set(snake.map(pointKey));
  const freeCells: Point[] = [];

  for (let y = 0; y < BOARD_SIZE; y += 1) {
    for (let x = 0; x < BOARD_SIZE; x += 1) {
      const point = { x, y };
      if (!occupied.has(pointKey(point))) {
        freeCells.push(point);
      }
    }
  }

  if (freeCells.length === 0) {
    return null;
  }

  const randomIndex = Math.floor(random() * freeCells.length);
  const index = Math.max(0, Math.min(randomIndex, freeCells.length - 1));
  return freeCells[index];
}

export function createInitialGame(
  random: () => number = Math.random,
): SnakeState {
  const center = Math.floor(BOARD_SIZE / 2);
  const snake = [
    { x: center, y: center },
    { x: center - 1, y: center },
    { x: center - 2, y: center },
  ];
  const food = createFood(snake, random);

  if (!food) {
    throw new Error('无法创建贪吃蛇初始食物');
  }

  return {
    direction: 'right',
    food,
    nextDirection: 'right',
    phase: 'idle',
    score: 0,
    snake,
  };
}

export function queueDirection(
  state: SnakeState,
  direction: Direction,
): SnakeState {
  if (
    state.phase !== 'running' ||
    state.nextDirection !== state.direction ||
    direction === oppositeDirections[state.direction] ||
    direction === state.direction
  ) {
    return state;
  }

  return {
    ...state,
    nextDirection: direction,
  };
}

export function advanceGame(
  state: SnakeState,
  random: () => number = Math.random,
): SnakeState {
  if (state.phase !== 'running') {
    return state;
  }

  const direction = state.nextDirection;
  const offset = directionOffsets[direction];
  const head = state.snake[0];
  const nextHead = {
    x: head.x + offset.x,
    y: head.y + offset.y,
  };

  if (
    nextHead.x < 0 ||
    nextHead.x >= BOARD_SIZE ||
    nextHead.y < 0 ||
    nextHead.y >= BOARD_SIZE
  ) {
    return {
      ...state,
      phase: 'gameOver',
    };
  }

  const ateFood =
    nextHead.x === state.food.x && nextHead.y === state.food.y;
  const collisionBody = ateFood ? state.snake : state.snake.slice(0, -1);
  const collidedWithSelf = collisionBody.some(
    (point) => point.x === nextHead.x && point.y === nextHead.y,
  );

  if (collidedWithSelf) {
    return {
      ...state,
      phase: 'gameOver',
    };
  }

  const snake = ateFood
    ? [nextHead, ...state.snake]
    : [nextHead, ...state.snake.slice(0, -1)];
  const score = ateFood ? state.score + 1 : state.score;

  if (snake.length === BOARD_SIZE * BOARD_SIZE) {
    return {
      ...state,
      direction,
      nextDirection: direction,
      phase: 'gameOver',
      score,
      snake,
    };
  }

  const food = ateFood ? createFood(snake, random) : state.food;

  if (!food) {
    return {
      ...state,
      direction,
      nextDirection: direction,
      phase: 'gameOver',
      score,
      snake,
    };
  }

  return {
    ...state,
    direction,
    food,
    nextDirection: direction,
    score,
    snake,
  };
}

export function getTickDelay(score: number) {
  return Math.max(
    MINIMUM_TICK_DELAY,
    INITIAL_TICK_DELAY - score * TICK_ACCELERATION,
  );
}
