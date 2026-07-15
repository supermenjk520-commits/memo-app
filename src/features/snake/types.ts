export const BOARD_SIZE = 20;

export type Direction = 'up' | 'down' | 'left' | 'right';

export type GamePhase = 'idle' | 'running' | 'paused' | 'gameOver';

export type Point = {
  x: number;
  y: number;
};

export type SnakeState = {
  direction: Direction;
  food: Point;
  nextDirection: Direction;
  phase: GamePhase;
  score: number;
  snake: Point[];
};
