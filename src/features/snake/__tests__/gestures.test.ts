import { getSwipeDirection } from '../gestures';

describe('getSwipeDirection', () => {
  it('ignores movement below the swipe threshold', () => {
    expect(getSwipeDirection(19, 0)).toBeNull();
    expect(getSwipeDirection(0, -19)).toBeNull();
  });

  it('uses the dominant horizontal movement', () => {
    expect(getSwipeDirection(40, 10)).toBe('right');
    expect(getSwipeDirection(-40, 10)).toBe('left');
  });

  it('uses the dominant vertical movement', () => {
    expect(getSwipeDirection(10, -40)).toBe('up');
    expect(getSwipeDirection(10, 40)).toBe('down');
  });

  it('supports a custom threshold', () => {
    expect(getSwipeDirection(30, 0, 40)).toBeNull();
    expect(getSwipeDirection(40, 0, 40)).toBe('right');
  });
});
