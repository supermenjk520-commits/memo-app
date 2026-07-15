import { useMemo, useState } from 'react';
import {
  PanResponder,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, radii } from '@/theme';
import { getSwipeDirection } from './gestures';
import {
  BOARD_SIZE,
  type Direction,
  type Point,
  type SnakeState,
} from './types';

type SnakeBoardProps = {
  game: SnakeState;
  onDirectionChange: (direction: Direction) => void;
  style?: StyleProp<ViewStyle>;
};

const cells = Array.from(
  { length: BOARD_SIZE * BOARD_SIZE },
  (_, index) => ({
    x: index % BOARD_SIZE,
    y: Math.floor(index / BOARD_SIZE),
  }),
);

function pointKey(point: Point) {
  return `${point.x}:${point.y}`;
}

export function SnakeBoard({
  game,
  onDirectionChange,
  style,
}: SnakeBoardProps) {
  const [boardSize, setBoardSize] = useState(0);
  const snakeCells = useMemo(
    () => new Set(game.snake.map(pointKey)),
    [game.snake],
  );
  const headKey = pointKey(game.snake[0]);
  const foodKey = pointKey(game.food);
  const cellSize = boardSize / BOARD_SIZE;
  const markerInset = Math.max(1, cellSize * 0.13);
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gestureState) =>
          Math.max(
            Math.abs(gestureState.dx),
            Math.abs(gestureState.dy),
          ) >= 4,
        onPanResponderRelease: (_event, gestureState) => {
          const direction = getSwipeDirection(
            gestureState.dx,
            gestureState.dy,
          );
          if (direction) {
            onDirectionChange(direction);
          }
        },
      }),
    [onDirectionChange],
  );

  return (
    <View
      {...panResponder.panHandlers}
      accessibilityLabel="贪吃蛇棋盘"
      accessibilityRole="image"
      onLayout={(event) => setBoardSize(event.nativeEvent.layout.width)}
      style={[styles.board, style]}>
      {cells.map((cell) => {
        const key = pointKey(cell);
        const isSnake = snakeCells.has(key);
        const isHead = key === headKey;
        const isFood = key === foodKey;

        return (
          <View
            key={key}
            style={[
              styles.cell,
              {
                height: cellSize,
                left: cell.x * cellSize,
                top: cell.y * cellSize,
                width: cellSize,
              },
              isSnake && styles.snakeCell,
              isHead && styles.headCell,
            ]}>
            {isFood ? (
              <View
                style={[
                  styles.food,
                  {
                    bottom: markerInset,
                    left: markerInset,
                    right: markerInset,
                    top: markerInset,
                  },
                ]}
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    aspectRatio: 1,
    width: '100%',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.gameGrid,
    borderRadius: radii.sm,
    backgroundColor: colors.gameBoard,
  },
  cell: {
    position: 'absolute',
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.gameGrid,
  },
  snakeCell: {
    backgroundColor: colors.gameSnake,
  },
  headCell: {
    backgroundColor: colors.gameSnakeHead,
  },
  food: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: colors.gameFood,
  },
});
