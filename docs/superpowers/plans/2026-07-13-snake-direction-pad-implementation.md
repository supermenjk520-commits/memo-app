# Snake Direction Pad Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an always-visible, cross-shaped on-screen direction pad below the Snake board while preserving swipe input and existing game rules.

**Architecture:** Create a focused `DirectionPad` presentation component that emits the existing `Direction` union and owns only button layout, accessibility, and disabled styling. `SnakeScreen` remains responsible for game phase decisions and passes the existing `changeDirection` callback; responsive sizing continues to come from the flex-based board region, while the direction pad reserves a stable 96-pixel control area below it.

**Tech Stack:** Expo 57, React Native 0.86, TypeScript 6, Jest 29, React Native Testing Library 14

---

### Task 1: Build the DirectionPad component

**Files:**
- Create: `src/features/snake/DirectionPad.tsx`
- Create: `src/features/snake/__tests__/DirectionPad.test.tsx`
- Reference: `src/features/snake/types.ts`
- Reference: `src/theme/index.ts`

- [ ] **Step 1: Write the failing component tests**

Create `src/features/snake/__tests__/DirectionPad.test.tsx`:

```tsx
import {
  fireEvent,
  render,
  within,
} from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { sizes } from '@/theme';
import { DirectionPad } from '../DirectionPad';

const controls = [
  ['向上', 'up'],
  ['向下', 'down'],
  ['向左', 'left'],
  ['向右', 'right'],
] as const;

describe('DirectionPad', () => {
  it('renders a stable cross-shaped layout with accessible touch targets', () => {
    const view = render(
      <DirectionPad disabled={false} onDirectionChange={jest.fn()} />,
    );

    const upButtons = within(
      view.getByTestId('direction-pad-up-row'),
    ).getAllByRole('button');
    const lowerButtons = within(
      view.getByTestId('direction-pad-lower-row'),
    ).getAllByRole('button');

    expect(
      upButtons.map((button) => button.props.accessibilityLabel),
    ).toEqual(['向上']);
    expect(
      lowerButtons.map((button) => button.props.accessibilityLabel),
    ).toEqual(['向左', '向下', '向右']);

    for (const [label] of controls) {
      const button = view.getByRole('button', { name: label });
      const style = StyleSheet.flatten(button.props.style);

      expect(style.minHeight).toBeGreaterThanOrEqual(
        sizes.touchTarget,
      );
      expect(style.minWidth).toBeGreaterThanOrEqual(
        sizes.touchTarget,
      );
    }

    const padStyle = StyleSheet.flatten(
      view.getByTestId('direction-pad').props.style,
    );
    expect(padStyle.minHeight).toBe(96);
  });

  it('emits the matching direction from every enabled button', () => {
    const onDirectionChange = jest.fn();
    const view = render(
      <DirectionPad
        disabled={false}
        onDirectionChange={onDirectionChange}
      />,
    );

    for (const [label] of controls) {
      fireEvent.press(view.getByRole('button', { name: label }));
    }

    expect(onDirectionChange.mock.calls).toEqual([
      ['up'],
      ['down'],
      ['left'],
      ['right'],
    ]);
  });

  it('exposes and enforces the disabled state', () => {
    const onDirectionChange = jest.fn();
    const view = render(
      <DirectionPad
        disabled
        onDirectionChange={onDirectionChange}
      />,
    );

    for (const [label] of controls) {
      const button = view.getByRole('button', { name: label });

      expect(button.props.accessibilityState.disabled).toBe(true);
      fireEvent.press(button);
    }

    expect(onDirectionChange).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run the component test to verify it fails**

Run:

```bash
npm test -- --runTestsByPath src/features/snake/__tests__/DirectionPad.test.tsx
```

Expected: FAIL because `../DirectionPad` does not exist.

- [ ] **Step 3: Implement the minimal DirectionPad component**

Create `src/features/snake/DirectionPad.tsx`:

```tsx
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, sizes, spacing } from '@/theme';
import type { Direction } from './types';

type DirectionPadProps = {
  disabled: boolean;
  onDirectionChange: (direction: Direction) => void;
};

type DirectionButtonProps = {
  accessibilityLabel: string;
  direction: Direction;
  disabled: boolean;
  glyph: string;
  onDirectionChange: (direction: Direction) => void;
};

export function DirectionPad({
  disabled,
  onDirectionChange,
}: DirectionPadProps) {
  return (
    <View
      accessibilityLabel="方向控制"
      style={styles.container}
      testID="direction-pad">
      <View style={styles.row} testID="direction-pad-up-row">
        <DirectionButton
          accessibilityLabel="向上"
          direction="up"
          disabled={disabled}
          glyph="↑"
          onDirectionChange={onDirectionChange}
        />
      </View>
      <View style={styles.row} testID="direction-pad-lower-row">
        <DirectionButton
          accessibilityLabel="向左"
          direction="left"
          disabled={disabled}
          glyph="←"
          onDirectionChange={onDirectionChange}
        />
        <DirectionButton
          accessibilityLabel="向下"
          direction="down"
          disabled={disabled}
          glyph="↓"
          onDirectionChange={onDirectionChange}
        />
        <DirectionButton
          accessibilityLabel="向右"
          direction="right"
          disabled={disabled}
          glyph="→"
          onDirectionChange={onDirectionChange}
        />
      </View>
    </View>
  );
}

function DirectionButton({
  accessibilityLabel,
  direction,
  disabled,
  glyph,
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
        disabled ? styles.buttonDisabled : styles.buttonEnabled,
        pressed && !disabled && styles.buttonPressed,
      ]}>
      <Text
        allowFontScaling={false}
        style={[
          styles.glyph,
          disabled ? styles.glyphDisabled : styles.glyphEnabled,
        ]}>
        {glyph}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    width: sizes.touchTarget * 3 + spacing.sm * 2,
    minHeight: sizes.touchTarget * 2 + spacing.sm,
    alignSelf: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  row: {
    minHeight: sizes.touchTarget,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  button: {
    minWidth: sizes.touchTarget,
    minHeight: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radii.md,
  },
  buttonEnabled: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  buttonDisabled: {
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  buttonPressed: {
    opacity: 0.72,
  },
  glyph: {
    fontSize: 22,
    fontWeight: '700',
  },
  glyphEnabled: {
    color: colors.accent,
  },
  glyphDisabled: {
    color: colors.textFaint,
  },
});
```

- [ ] **Step 4: Run the component test to verify it passes**

Run:

```bash
npm test -- --runTestsByPath src/features/snake/__tests__/DirectionPad.test.tsx
```

Expected: PASS with 1 suite and 3 tests.

- [ ] **Step 5: Run focused static checks**

Run:

```bash
npm run typecheck
npm run lint
```

Expected: both commands exit with code 0 and report no TypeScript or ESLint errors.

- [ ] **Step 6: Commit the component**

```bash
git add src/features/snake/DirectionPad.tsx src/features/snake/__tests__/DirectionPad.test.tsx
git commit -m "feat: add snake direction pad"
```

Expected: one commit containing only the new component and its tests.

### Task 2: Connect DirectionPad to SnakeScreen

**Files:**
- Modify: `src/app/__tests__/snake.test.tsx`
- Modify: `src/app/snake.tsx`
- Test: `src/features/snake/__tests__/DirectionPad.test.tsx`

- [ ] **Step 1: Add page-level failing assertions for phase behavior**

In `src/app/__tests__/snake.test.tsx`, add these helpers after `changeDirection`:

```tsx
const directionLabels = ['向上', '向下', '向左', '向右'] as const;

function expectDirectionPadDisabled(
  view: ReturnType<typeof render>,
) {
  for (const label of directionLabels) {
    expect(
      view.getByRole('button', { name: label }).props
        .accessibilityState.disabled,
    ).toBe(true);
  }
}
```

Add this assertion to the existing idle test before pressing `开始游戏`:

```tsx
expectDirectionPadDisabled(view);
```

Replace the existing running-game test with:

```tsx
it('accepts button and swipe directions while running, then pauses', async () => {
  mockGame('running');
  const view = await render(<SnakeScreen />);

  mockedSnakeBoard.mock.calls[0][0].onDirectionChange('up');
  expect(changeDirection).toHaveBeenLastCalledWith('up');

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
```

Add `expectDirectionPadDisabled(view);` after rendering in both the paused-game and game-over tests.

- [ ] **Step 2: Run the page test to verify it fails**

Run:

```bash
npm test -- --runTestsByPath src/app/__tests__/snake.test.tsx
```

Expected: FAIL because no buttons named `向上`, `向下`, `向左`, or `向右` are rendered by `SnakeScreen`.

- [ ] **Step 3: Render DirectionPad between the board and phase actions**

In `src/app/snake.tsx`, add the import:

```tsx
import { DirectionPad } from '@/features/snake/DirectionPad';
```

Insert this block after the closing `</View>` for `snake-board-region` and before `<View style={styles.actionRegion}>`:

```tsx
<DirectionPad
  disabled={game.phase !== 'running'}
  onDirectionChange={changeDirection}
/>
```

No direction validation is added here. Both swipe and button input must keep calling the same `changeDirection` function so the existing engine remains the single owner of reverse-direction rejection.

- [ ] **Step 4: Run component and page tests to verify they pass**

Run:

```bash
npm test -- --runTestsByPath src/features/snake/__tests__/DirectionPad.test.tsx src/app/__tests__/snake.test.tsx
```

Expected: PASS with 2 suites and 8 tests. The existing swipe assertion, pause/resume flow, restart flow, and score rendering remain green.

- [ ] **Step 5: Commit the screen integration**

```bash
git add src/app/snake.tsx src/app/__tests__/snake.test.tsx
git commit -m "feat: connect snake direction controls"
```

Expected: one commit containing the page integration and phase-state tests.

### Task 3: Verify responsive layout and record pending device checks

**Files:**
- Modify: `docs/testing/manual-acceptance.md`
- Test: `src/app/__tests__/snake.test.tsx`
- Test: `src/features/snake/__tests__/DirectionPad.test.tsx`

- [ ] **Step 1: Run focused layout and interaction tests**

Run:

```bash
npm test -- --runTestsByPath src/features/snake/__tests__/DirectionPad.test.tsx src/app/__tests__/snake.test.tsx
```

Expected: PASS. The 96-pixel direction pad height is stable, every button has at least a 44-by-44 touch target, and the board still calculates a 335-by-335 square inside a 375-by-400 measured play region.

- [ ] **Step 2: Start or reuse the Expo web server**

First check whether the previous server is still listening:

```powershell
Get-NetTCPConnection -LocalPort 8082 -State Listen -ErrorAction SilentlyContinue
```

If no listener is returned, run:

```bash
npm run web -- --port 8082
```

Expected: Expo reports the web app at `http://localhost:8082`. Keep the process running for user testing.

- [ ] **Step 3: Perform the manual acceptance pass**

At both 375×667 and 375×430 viewport sizes, verify all of the following:

1. The first direction-pad row contains only `向上`.
2. The second row is ordered `向左`, `向下`, `向右`.
3. The score bar, board, direction pad, status text, and phase action buttons do not overlap.
4. The page has no horizontal or vertical overflow.
5. Before starting, while paused, and after game over, all four direction buttons are grey and do nothing.
6. While running, all four direction buttons respond; an immediate reverse turn is still ignored by the engine.
7. Swiping on the board still changes direction.

Expected: all seven checks pass at both viewport sizes. If browser automation cannot open localhost because of its security policy, leave the server running and complete these checks in the user's browser without changing browser security settings.

- [ ] **Step 4: Add an honest acceptance record**

Append this section to `docs/testing/manual-acceptance.md` after the existing Snake acceptance table, changing only `待用户复测` to `通过` after the user confirms the visual checks:

```markdown
## 贪吃蛇方向键验收（2026-07-13）

| 验收项目 | 结果 | 实际结果 |
|---|---|---|
| 十字方向键布局 | 待用户复测 | 棋盘下方第一行居中显示向上，第二行依次显示向左、向下、向右 |
| 游戏阶段禁用态 | 自动化通过 | idle、paused、gameOver 阶段四个按钮均禁用，running 阶段启用 |
| 点击与滑动输入 | 自动化通过 | 按钮和棋盘滑动共用 `changeDirection`，引擎继续拒绝立即反向 |
| 375×667 布局 | 待用户复测 | 得分栏、棋盘、方向键和阶段操作区应无重叠或溢出 |
| 375×430 短屏布局 | 待用户复测 | 棋盘按剩余空间缩小，方向键和阶段操作区应保持完整可见 |
| 无障碍与触控尺寸 | 自动化通过 | 四个按钮具备中文无障碍名称，触控区不小于 44×44 |
```

- [ ] **Step 5: Commit the acceptance record**

```bash
git add docs/testing/manual-acceptance.md
git commit -m "docs: record snake direction pad acceptance"
```

Expected: one documentation-only commit that does not claim unperformed visual checks have passed.

### Task 4: Run the full regression suite

**Files:**
- Verify: `src/features/snake/DirectionPad.tsx`
- Verify: `src/features/snake/__tests__/DirectionPad.test.tsx`
- Verify: `src/app/snake.tsx`
- Verify: `src/app/__tests__/snake.test.tsx`
- Verify: `docs/testing/manual-acceptance.md`

- [ ] **Step 1: Run all Jest tests**

Run:

```bash
npm test
```

Expected: all test suites and tests pass with no snapshots updated unexpectedly.

- [ ] **Step 2: Run TypeScript and lint checks**

Run:

```bash
npm run typecheck
npm run lint
```

Expected: both commands exit with code 0 and report no errors.

- [ ] **Step 3: Check patch formatting and repository state**

Run:

```bash
git diff --check
git status --short --branch
```

Expected: `git diff --check` produces no output. `git status` shows branch `feature/snake-game` with no uncommitted implementation changes; the Expo server may still be running for user testing.

- [ ] **Step 4: Review the final commit sequence**

Run:

```bash
git log --oneline -5
```

Expected: the recent history includes these focused commits in order:

```text
docs: record snake direction pad acceptance
feat: connect snake direction controls
feat: add snake direction pad
docs: add snake direction pad implementation plan
docs: design snake direction pad
```
