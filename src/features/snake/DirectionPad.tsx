import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, sizes, spacing } from '@/theme';
import type { Direction } from './types';

type DirectionPadProps = {
  disabled: boolean;
  onDirectionChange: (direction: Direction) => void;
};

type DirectionButtonProps = {
  accessibilityLabel: string;
  arrow: string;
  direction: Direction;
  disabled: boolean;
  onDirectionChange: (direction: Direction) => void;
};

function DirectionButton({
  accessibilityLabel,
  arrow,
  direction,
  disabled,
  onDirectionChange,
}: DirectionButtonProps) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => onDirectionChange(direction)}
      style={({ pressed }) => [
        styles.button,
        disabled && styles.disabledButton,
        pressed && !disabled && styles.buttonPressed,
      ]}>
      <Text
        allowFontScaling={false}
        style={[styles.arrow, disabled && styles.disabledArrow]}>
        {arrow}
      </Text>
    </Pressable>
  );
}

export function DirectionPad({
  disabled,
  onDirectionChange,
}: DirectionPadProps) {
  return (
    <View style={styles.pad} testID="direction-pad">
      <View style={styles.topRow} testID="direction-pad-top-row">
        <DirectionButton
          accessibilityLabel="向上"
          arrow="↑"
          direction="up"
          disabled={disabled}
          onDirectionChange={onDirectionChange}
        />
      </View>
      <View style={styles.bottomRow} testID="direction-pad-bottom-row">
        <DirectionButton
          accessibilityLabel="向左"
          arrow="←"
          direction="left"
          disabled={disabled}
          onDirectionChange={onDirectionChange}
        />
        <DirectionButton
          accessibilityLabel="向下"
          arrow="↓"
          direction="down"
          disabled={disabled}
          onDirectionChange={onDirectionChange}
        />
        <DirectionButton
          accessibilityLabel="向右"
          arrow="→"
          direction="right"
          disabled={disabled}
          onDirectionChange={onDirectionChange}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: {
    width: sizes.touchTarget * 3 + spacing.sm * 2,
    height: 96,
    minHeight: 96,
    alignSelf: 'center',
    alignItems: 'center',
    gap: spacing.sm,
  },
  topRow: {
    width: '100%',
    alignItems: 'center',
  },
  bottomRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  button: {
    width: sizes.touchTarget,
    minWidth: sizes.touchTarget,
    height: sizes.touchTarget,
    minHeight: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
  },
  disabledButton: {
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  buttonPressed: {
    opacity: 0.72,
  },
  arrow: {
    color: colors.accent,
    fontSize: 24,
    fontWeight: '700',
  },
  disabledArrow: {
    color: colors.textFaint,
  },
});
