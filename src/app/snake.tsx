import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DirectionPad } from '@/features/snake/DirectionPad';
import { SnakeBoard } from '@/features/snake/SnakeBoard';
import { useSnakeGame } from '@/features/snake/useSnakeGame';
import { colors, radii, sizes, spacing } from '@/theme';

export default function SnakeScreen() {
  const {
    changeDirection,
    game,
    highScore,
    pause,
    restart,
    resume,
    start,
  } = useSnakeGame();
  const [boardSize, setBoardSize] = useState(0);

  const measureBoardRegion = (event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    const availableHeight = height - spacing.md * 2;
    const availableWidth = width - spacing.lg * 2;
    setBoardSize(
      Math.max(
        0,
        Math.floor(Math.min(availableHeight, availableWidth)),
      ),
    );
  };

  return (
    <SafeAreaView
      edges={['right', 'bottom', 'left']}
      style={styles.safeArea}>
      <View style={styles.scoreBar}>
        <View style={styles.scoreItem}>
          <Text style={styles.scoreLabel}>当前得分</Text>
          <Text style={styles.scoreValue}>{game.score}</Text>
        </View>
        <View style={styles.scoreDivider} />
        <View style={styles.scoreItem}>
          <Text style={styles.scoreLabel}>最高分</Text>
          <Text style={styles.scoreValue}>{highScore}</Text>
        </View>
      </View>

      <View
        onLayout={measureBoardRegion}
        style={styles.boardRegion}
        testID="snake-board-region">
        <SnakeBoard
          game={game}
          onDirectionChange={changeDirection}
          style={
            boardSize > 0
              ? { height: boardSize, width: boardSize }
              : styles.boardFallback
          }
        />
      </View>

      <DirectionPad
        disabled={game.phase !== 'running'}
        onDirectionChange={changeDirection}
      />

      <View style={styles.actionRegion}>
        {game.phase === 'idle' ? (
          <ActionButton label="开始游戏" onPress={start} primary />
        ) : null}

        {game.phase === 'running' ? (
          <ActionButton label="暂停" onPress={pause} />
        ) : null}

        {game.phase === 'paused' ? (
          <>
            <Text style={styles.statusText}>已暂停</Text>
            <View style={styles.actionRow}>
              <ActionButton
                label="继续游戏"
                onPress={resume}
                primary
              />
              <ActionButton label="重新开始" onPress={restart} />
            </View>
          </>
        ) : null}

        {game.phase === 'gameOver' ? (
          <>
            <View
              accessible
              accessibilityLabel={`游戏结束，本局得分 ${game.score}`}
              accessibilityLiveRegion="polite"
              style={styles.gameOverSummary}
              testID="snake-game-over-summary">
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                numberOfLines={1}
                style={[
                  styles.statusText,
                  styles.gameOverSummaryText,
                ]}>
                游戏结束
              </Text>
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                numberOfLines={1}
                style={[
                  styles.finalScore,
                  styles.gameOverSummaryText,
                ]}>
                本局得分 {game.score}
              </Text>
            </View>
            <ActionButton label="再来一局" onPress={restart} primary />
          </>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  primary?: boolean;
};

function ActionButton({
  label,
  onPress,
  primary = false,
}: ActionButtonProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,
        primary ? styles.primaryButton : styles.secondaryButton,
        pressed && styles.buttonPressed,
      ]}>
      <Text
        style={
          primary
            ? styles.primaryButtonText
            : styles.secondaryButtonText
        }>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scoreBar: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  scoreItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreLabel: {
    color: colors.textMuted,
    fontSize: 13,
  },
  scoreValue: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
  },
  scoreDivider: {
    width: StyleSheet.hairlineWidth,
    height: 34,
    backgroundColor: colors.border,
  },
  boardRegion: {
    flex: 1,
    minHeight: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  boardFallback: {
    maxWidth: 520,
  },
  actionRegion: {
    minHeight: 108,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  actionRow: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.md,
  },
  statusText: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  finalScore: {
    color: colors.textMuted,
    fontSize: 14,
  },
  gameOverSummary: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  gameOverSummaryText: {
    flexShrink: 1,
  },
  actionButton: {
    minWidth: 132,
    minHeight: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderRadius: radii.md,
  },
  primaryButton: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  secondaryButton: {
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  primaryButtonText: {
    color: colors.onAccent,
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButtonText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  buttonPressed: {
    opacity: 0.76,
  },
});
