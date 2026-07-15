import type { Direction } from './types';

export function getSwipeDirection(
  dx: number,
  dy: number,
  threshold = 20,
): Direction | null {
  const horizontalDistance = Math.abs(dx);
  const verticalDistance = Math.abs(dy);

  if (Math.max(horizontalDistance, verticalDistance) < threshold) {
    return null;
  }

  if (horizontalDistance >= verticalDistance) {
    return dx >= 0 ? 'right' : 'left';
  }

  return dy >= 0 ? 'down' : 'up';
}
