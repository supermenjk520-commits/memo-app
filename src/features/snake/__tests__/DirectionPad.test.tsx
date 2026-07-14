import {
  fireEvent,
  render,
  userEvent,
  within,
} from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { colors, sizes, spacing } from '@/theme';
import { DirectionPad } from '../DirectionPad';

describe('DirectionPad', () => {
  it('lays out one up button above left, down and right with stable touch targets', async () => {
    const view = await render(
      <DirectionPad disabled={false} onDirectionChange={jest.fn()} />,
    );
    const topRow = view.getByTestId('direction-pad-top-row');
    const bottomRow = view.getByTestId('direction-pad-bottom-row');
    const topButtons = within(topRow).getAllByRole('button');
    const bottomButtons = within(bottomRow).getAllByRole('button');

    expect(
      topButtons.map((button) => button.props.accessibilityLabel),
    ).toEqual(['向上']);
    expect(
      bottomButtons.map((button) => button.props.accessibilityLabel),
    ).toEqual(['向左', '向下', '向右']);

    for (const button of [...topButtons, ...bottomButtons]) {
      const style = StyleSheet.flatten(button.props.style);

      expect(style.minWidth).toBeGreaterThanOrEqual(sizes.touchTarget);
      expect(style.minHeight).toBeGreaterThanOrEqual(sizes.touchTarget);
      expect(style.backgroundColor).toBe(colors.accentSoft);
      expect(style.borderColor).toBe(colors.accent);
    }

    expect(
      StyleSheet.flatten(view.getByTestId('direction-pad').props.style),
    ).toEqual(
      expect.objectContaining({
        alignSelf: 'center',
        height: 96,
        minHeight: 96,
        width: sizes.touchTarget * 3 + spacing.sm * 2,
      }),
    );
  });

  it('submits up, down, left and right when enabled', async () => {
    const onDirectionChange = jest.fn();
    const view = await render(
      <DirectionPad
        disabled={false}
        onDirectionChange={onDirectionChange}
      />,
    );

    await fireEvent.press(view.getByRole('button', { name: '向上' }));
    await fireEvent.press(view.getByRole('button', { name: '向下' }));
    await fireEvent.press(view.getByRole('button', { name: '向左' }));
    await fireEvent.press(view.getByRole('button', { name: '向右' }));

    expect(onDirectionChange.mock.calls).toEqual([
      ['up'],
      ['down'],
      ['left'],
      ['right'],
    ]);
  });

  it('shows feedback while an enabled direction button is pressed', async () => {
    const view = await render(
      <DirectionPad disabled={false} onDirectionChange={jest.fn()} />,
    );
    const upButton = view.getByRole('button', { name: '向上' });
    const observedOpacities: (number | undefined)[] = [];
    const user = userEvent.setup({
      advanceTimers: () => {
        observedOpacities.push(
          StyleSheet.flatten(
            view.getByRole('button', { name: '向上' }).props.style,
          ).opacity,
        );
      },
    });

    expect(StyleSheet.flatten(upButton.props.style).opacity).toBeUndefined();

    await user.press(upButton);
    expect(observedOpacities).toContain(0.72);
    expect(
      StyleSheet.flatten(
        view.getByRole('button', { name: '向上' }).props.style,
      ).opacity,
    ).toBeUndefined();
  });

  it('marks every button disabled and blocks direction changes', async () => {
    const onDirectionChange = jest.fn();
    const view = await render(
      <DirectionPad
        disabled
        onDirectionChange={onDirectionChange}
      />,
    );
    const buttons = view.getAllByRole('button', {
      includeHiddenElements: true,
    });
    const user = userEvent.setup();

    expect(buttons).toHaveLength(4);
    for (const button of buttons) {
      const style = StyleSheet.flatten(button.props.style);

      expect(button.props.accessibilityState).toEqual({ disabled: true });
      expect(style.backgroundColor).toBe(colors.surfaceMuted);
      expect(style.borderColor).toBe(colors.border);
      await user.press(button);
      expect(StyleSheet.flatten(button.props.style).opacity).toBeUndefined();
    }

    expect(onDirectionChange).not.toHaveBeenCalled();
  });
});
