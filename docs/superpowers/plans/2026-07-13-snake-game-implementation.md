# 贪吃蛇小游戏 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在现有 Expo 备忘录应用中加入可滑动控制、逐步加速并保存最高分的经典贪吃蛇小游戏。

**Architecture:** 游戏规则放在不依赖 React Native 的纯 TypeScript 引擎中，React Hook 负责计时器、生命周期和持久化，棋盘组件只负责绘制与手势转换。独立 Expo Router 页面组合这些单元，现有 SQLite 仓库增加最高分读写接口。

**Tech Stack:** React Native 0.86、Expo SDK 57、Expo Router、TypeScript、expo-sqlite、Jest、React Native Testing Library

---

## 文件结构

- Create: `src/features/snake/types.ts`：游戏领域类型和常量。
- Create: `src/features/snake/engine.ts`：纯函数游戏引擎。
- Create: `src/features/snake/gestures.ts`：滑动位移到方向的转换。
- Create: `src/features/snake/useSnakeGame.ts`：计时、暂停、最高分和页面生命周期。
- Create: `src/features/snake/SnakeBoard.tsx`：响应式棋盘及手势接入。
- Create: `src/app/snake.tsx`：贪吃蛇页面。
- Create: `src/features/snake/__tests__/engine.test.ts`：规则单元测试。
- Create: `src/features/snake/__tests__/gestures.test.ts`：手势单元测试。
- Create: `src/features/snake/__tests__/useSnakeGame.test.tsx`：Hook 状态与持久化测试。
- Create: `src/app/__tests__/snake.test.tsx`：页面状态测试。
- Modify: `src/db/repository.ts`：最高分表和读写函数。
- Modify: `src/db/__tests__/repository.test.ts`：最高分仓库测试。
- Modify: `src/app/index.tsx`：小游戏入口。
- Modify: `src/app/__tests__/index.test.tsx`：入口导航测试。
- Modify: `src/app/_layout.tsx`：注册贪吃蛇页面标题。
- Modify: `src/theme/index.ts`：补充棋盘所需的语义颜色。

### Task 1: 纯 TypeScript 游戏引擎

**Files:**
- Create: `src/features/snake/types.ts`
- Create: `src/features/snake/engine.ts`
- Test: `src/features/snake/__tests__/engine.test.ts`

- [ ] **Step 1: 写初始状态、转向、移动、增长和碰撞的失败测试**

测试使用固定随机数，明确要求初始蛇长 3、禁止反向、每次只接受一个待处理方向、允许进入即将移走的尾格、碰墙与自撞结束：

```ts
import {
  advanceGame,
  createInitialGame,
  getTickDelay,
  queueDirection,
} from '../engine';

it('creates a centered three-cell snake and one free food cell', () => {
  const state = createInitialGame(() => 0);
  expect(state.snake).toEqual([
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ]);
  expect(state.snake).not.toContainEqual(state.food);
  expect(state.score).toBe(0);
});

it('rejects reverse and additional turns before the next tick', () => {
  const state = createInitialGame(() => 0);
  expect(queueDirection(state, 'left').nextDirection).toBe('right');
  const up = queueDirection(state, 'up');
  expect(queueDirection(up, 'left').nextDirection).toBe('up');
});

it('grows and scores when the next head reaches food', () => {
  const state = {
    ...createInitialGame(() => 0),
    food: { x: 11, y: 10 },
  };
  const next = advanceGame(state, () => 0);
  expect(next.snake).toHaveLength(4);
  expect(next.score).toBe(1);
});

it('ends on a wall or occupied body cell', () => {
  const wallState = {
    ...createInitialGame(() => 0),
    snake: [{ x: 19, y: 10 }, { x: 18, y: 10 }, { x: 17, y: 10 }],
  };
  expect(advanceGame(wallState, () => 0).phase).toBe('gameOver');

  const selfState = {
    ...createInitialGame(() => 0),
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
  expect(advanceGame(selfState, () => 0).phase).toBe('gameOver');
});

it('allows the head to enter the tail cell when the tail moves away', () => {
  const state = {
    ...createInitialGame(() => 0),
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
  expect(advanceGame(state, () => 0).phase).not.toBe('gameOver');
});

it('ends after eating the last free cell', () => {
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
    ...createInitialGame(() => 0),
    direction: 'right' as const,
    nextDirection: 'right' as const,
    food,
    score: 398,
    snake,
  };
  const next = advanceGame(state, () => 0);
  expect(next.phase).toBe('gameOver');
  expect(next.snake).toHaveLength(400);
});

it('accelerates to an 80 ms floor', () => {
  expect(getTickDelay(0)).toBe(180);
  expect(getTickDelay(5)).toBe(140);
  expect(getTickDelay(100)).toBe(80);
});
```

- [ ] **Step 2: 运行引擎测试并确认因模块不存在而失败**

Run: `npm test -- --runTestsByPath src/features/snake/__tests__/engine.test.ts`

Expected: FAIL，Jest 报告无法解析 `../engine`。

- [ ] **Step 3: 实现领域类型、初始化和方向队列**

`types.ts` 定义：

```ts
export const BOARD_SIZE = 20;
export type Direction = 'up' | 'down' | 'left' | 'right';
export type GamePhase = 'idle' | 'running' | 'paused' | 'gameOver';
export type Point = { x: number; y: number };
export type SnakeState = {
  direction: Direction;
  nextDirection: Direction;
  food: Point;
  phase: GamePhase;
  score: number;
  snake: Point[];
};
```

`engine.ts` 导出 `createInitialGame`、`queueDirection`、`advanceGame` 和 `getTickDelay`。生成食物时枚举全部空格，并用 `Math.floor(random() * freeCells.length)` 选择一个格子。

- [ ] **Step 4: 实现移动、尾格例外、碰撞、增长和满棋盘结束**

移动时先计算新蛇头。未吃到食物时，碰撞集合不包含即将移除的尾格；吃到食物时使用完整蛇身检查。成功移动后把 `direction` 和 `nextDirection` 都设置为本次实际方向。

- [ ] **Step 5: 运行引擎测试并确认通过**

Run: `npm test -- --runTestsByPath src/features/snake/__tests__/engine.test.ts`

Expected: PASS，所有引擎行为通过。

- [ ] **Step 6: 提交游戏引擎**

```bash
git add src/features/snake/types.ts src/features/snake/engine.ts src/features/snake/__tests__/engine.test.ts
git commit -m "feat: add snake game engine"
```

### Task 2: SQLite 最高分存储

**Files:**
- Modify: `src/db/repository.ts`
- Modify: `src/db/__tests__/repository.test.ts`

- [ ] **Step 1: 写表初始化、读取默认值和只增不减保存的失败测试**

在仓库测试中加入：

```ts
it('initializes the game score table', async () => {
  const database = createDatabase();
  await createMemoRepository(database).initializeDatabase();
  expect(database.execAsync).toHaveBeenCalledWith(
    expect.stringContaining('CREATE TABLE IF NOT EXISTS game_scores'),
  );
});

it('returns zero when the snake high score has not been saved', async () => {
  const database = createDatabase({ getFirstAsync: jest.fn(async () => null) });
  await expect(createMemoRepository(database).getSnakeHighScore()).resolves.toBe(0);
});

it('upserts the snake high score without lowering it', async () => {
  const database = createDatabase();
  await createMemoRepository(database).saveSnakeHighScore(12);
  expect(database.runAsync).toHaveBeenCalledWith(
    expect.stringContaining('MAX(game_scores.high_score, excluded.high_score)'),
    ['snake', 12],
  );
});
```

- [ ] **Step 2: 运行仓库测试并确认新接口缺失**

Run: `npm test -- --runTestsByPath src/db/__tests__/repository.test.ts`

Expected: FAIL，`getSnakeHighScore` 和 `saveSnakeHighScore` 尚不存在。

- [ ] **Step 3: 增加表结构和仓库方法**

在初始化 SQL 中加入：

```sql
CREATE TABLE IF NOT EXISTS game_scores (
  game TEXT PRIMARY KEY NOT NULL,
  high_score INTEGER NOT NULL DEFAULT 0 CHECK (high_score >= 0)
);
```

仓库方法读取 `SELECT high_score FROM game_scores WHERE game = ?`，无记录返回 0；保存使用 SQLite UPSERT，并通过 `MAX` 保证旧纪录不会被较小分数覆盖。

- [ ] **Step 4: 暴露模块级最高分函数**

在 `repository.ts` 底部导出：

```ts
export async function getSnakeHighScore() {
  return (await getRepository()).getSnakeHighScore();
}

export async function saveSnakeHighScore(score: number) {
  return (await getRepository()).saveSnakeHighScore(score);
}
```

- [ ] **Step 5: 运行仓库测试并确认通过**

Run: `npm test -- --runTestsByPath src/db/__tests__/repository.test.ts`

Expected: PASS，原有数据层测试继续通过。

- [ ] **Step 6: 提交最高分存储**

```bash
git add src/db/repository.ts src/db/__tests__/repository.test.ts
git commit -m "feat: persist snake high score"
```

### Task 3: 游戏 Hook 与生命周期

**Files:**
- Create: `src/features/snake/useSnakeGame.ts`
- Test: `src/features/snake/__tests__/useSnakeGame.test.tsx`

- [ ] **Step 1: 写开始、计时、暂停和最高分的失败测试**

使用 Jest 假定时器并 mock 数据仓库：

```ts
jest.mock('@/db/repository', () => ({
  getSnakeHighScore: jest.fn(),
  saveSnakeHighScore: jest.fn(),
}));

it('loads the high score and advances after starting', async () => {
  jest.mocked(getSnakeHighScore).mockResolvedValue(7);
  const hook = renderHook(() => useSnakeGame({ random: () => 0 }));
  await waitFor(() => expect(hook.result.current.highScore).toBe(7));
  act(() => hook.result.current.start());
  const firstHead = hook.result.current.game.snake[0];
  act(() => jest.advanceTimersByTime(180));
  expect(hook.result.current.game.snake[0].x).toBe(firstHead.x + 1);
});

it('pauses without advancing and resumes on demand', () => {
  const hook = renderHook(() => useSnakeGame({ random: () => 0 }));
  act(() => hook.result.current.start());
  act(() => hook.result.current.pause());
  act(() => jest.advanceTimersByTime(1000));
  expect(hook.result.current.game.phase).toBe('paused');
});

it('updates and saves a new record when the game ends', async () => {
  jest.mocked(getSnakeHighScore).mockResolvedValue(0);
  const createGame = () => ({
    ...createInitialGame(() => 0),
    food: { x: 0, y: 0 },
    score: 4,
    snake: [{ x: 19, y: 10 }, { x: 18, y: 10 }, { x: 17, y: 10 }],
  });
  const hook = renderHook(() =>
    useSnakeGame({ createGame, random: () => 0 }),
  );
  act(() => hook.result.current.start());
  act(() => jest.advanceTimersByTime(148));
  await waitFor(() => expect(hook.result.current.highScore).toBe(4));
  expect(saveSnakeHighScore).toHaveBeenCalledWith(4);
});

it('keeps the game usable when score loading fails', async () => {
  jest.mocked(getSnakeHighScore).mockRejectedValue(new Error('read failed'));
  const hook = renderHook(() => useSnakeGame({ random: () => 0 }));
  await waitFor(() => expect(hook.result.current.highScore).toBe(0));
  act(() => hook.result.current.start());
  expect(hook.result.current.game.phase).toBe('running');
});

it('pauses when the app leaves the active state', () => {
  const hook = renderHook(() => useSnakeGame({ random: () => 0 }));
  act(() => hook.result.current.start());
  act(() => emitAppState('background'));
  expect(hook.result.current.game.phase).toBe('paused');
});
```

`emitAppState` 是测试文件内对 AppState 订阅回调的辅助函数。`createGame` 是 Hook 的依赖注入入口，默认值仍为 `() => createInitialGame(random)`，生产页面不传该选项。

- [ ] **Step 2: 运行 Hook 测试并确认因模块不存在而失败**

Run: `npm test -- --runTestsByPath src/features/snake/__tests__/useSnakeGame.test.tsx`

Expected: FAIL，无法解析 `../useSnakeGame`。

- [ ] **Step 3: 实现 Hook 的公开接口**

```ts
export type UseSnakeGameOptions = {
  createGame?: () => SnakeState;
  random?: () => number;
};

export function useSnakeGame(options: UseSnakeGameOptions = {}) {
  return {
    changeDirection,
    game,
    highScore,
    pause,
    resume,
    restart,
    start,
  };
}
```

使用单次 `setTimeout` 驱动移动，以便分数变化后按 `getTickDelay(score)` 自动调整下一次间隔。每次 effect 清理旧计时器。

- [ ] **Step 4: 接入最高分和生命周期暂停**

挂载时调用 `getSnakeHighScore()`；游戏结束且分数超过当前纪录时先更新内存，再异步调用 `saveSnakeHighScore()`。监听 `AppState`，状态离开 `active` 时调用 `pause()`；使用 `useFocusEffect` 的清理函数在页面失焦时暂停。

- [ ] **Step 5: 运行 Hook 测试并确认通过**

Run: `npm test -- --runTestsByPath src/features/snake/__tests__/useSnakeGame.test.tsx`

Expected: PASS，无 act 警告或未清理计时器。

- [ ] **Step 6: 提交游戏 Hook**

```bash
git add src/features/snake/useSnakeGame.ts src/features/snake/__tests__/useSnakeGame.test.tsx
git commit -m "feat: manage snake game lifecycle"
```

### Task 4: 手势、棋盘和游戏页面

**Files:**
- Create: `src/features/snake/gestures.ts`
- Create: `src/features/snake/SnakeBoard.tsx`
- Create: `src/features/snake/__tests__/gestures.test.ts`
- Create: `src/app/snake.tsx`
- Create: `src/app/__tests__/snake.test.tsx`
- Modify: `src/theme/index.ts`

- [ ] **Step 1: 写手势方向和页面状态的失败测试**

`gestures.test.ts` 验证小于 20 像素返回 `null`，并验证水平或垂直主位移：

```ts
expect(getSwipeDirection(19, 0)).toBeNull();
expect(getSwipeDirection(40, 10)).toBe('right');
expect(getSwipeDirection(-40, 10)).toBe('left');
expect(getSwipeDirection(10, -40)).toBe('up');
expect(getSwipeDirection(10, 40)).toBe('down');
```

页面测试 mock `useSnakeGame`，验证分数、最高分、棋盘以及 `idle`、`running`、`paused`、`gameOver` 对应按钮和提示。

- [ ] **Step 2: 运行新增测试并确认模块不存在**

Run: `npm test -- --runTestsByPath src/features/snake/__tests__/gestures.test.ts src/app/__tests__/snake.test.tsx`

Expected: FAIL，手势、棋盘或页面模块尚不存在。

- [ ] **Step 3: 实现手势转换和响应式棋盘**

`getSwipeDirection(dx, dy, threshold = 20)` 先判断最大绝对位移是否达到阈值，再依据主轴返回方向。`SnakeBoard` 使用 `PanResponder.create`，在释放时调用该函数并把非空方向传给 `onDirectionChange`。

棋盘通过 `onLayout` 获取可用宽度，渲染 20 × 20 个稳定格子；使用坐标集合决定空格、蛇身、蛇头和食物样式。组件提供 `accessibilityLabel="贪吃蛇棋盘"`。

- [ ] **Step 4: 实现贪吃蛇页面和语义颜色**

在主题中加入 `gameGrid`、`gameSnake`、`gameSnakeHead` 和 `gameFood`。页面使用 `SafeAreaView`、固定高度分数栏、自适应棋盘区和底部操作区，按钮文字严格对应状态：

```ts
idle -> 开始游戏
running -> 暂停
paused -> 继续游戏、重新开始
gameOver -> 游戏结束、本局得分、再来一局
```

- [ ] **Step 5: 运行手势和页面测试并确认通过**

Run: `npm test -- --runTestsByPath src/features/snake/__tests__/gestures.test.ts src/app/__tests__/snake.test.tsx`

Expected: PASS，按钮文字、分数和棋盘均可查询。

- [ ] **Step 6: 提交游戏页面**

```bash
git add src/features/snake/gestures.ts src/features/snake/SnakeBoard.tsx src/features/snake/__tests__/gestures.test.ts src/app/snake.tsx src/app/__tests__/snake.test.tsx src/theme/index.ts
git commit -m "feat: add snake game screen"
```

### Task 5: 首页入口、路由和完整验证

**Files:**
- Modify: `src/app/index.tsx`
- Modify: `src/app/__tests__/index.test.tsx`
- Modify: `src/app/_layout.tsx`
- Modify: `docs/testing/manual-acceptance.md`

- [ ] **Step 1: 写首页入口导航的失败测试**

```ts
it('opens the snake game from the home header', async () => {
  const view = render(<HomeScreen />);
  await view.findByRole('tab', { name: '未分类' });
  fireEvent.press(view.getByRole('button', { name: '打开小游戏' }));
  expect(router.push).toHaveBeenCalledWith('/snake');
});
```

- [ ] **Step 2: 运行首页测试并确认找不到入口**

Run: `npm test -- --runTestsByPath src/app/__tests__/index.test.tsx`

Expected: FAIL，无法找到无障碍名称“打开小游戏”的按钮。

- [ ] **Step 3: 增加首页文字按钮和 Stack 路由**

在首页标题右侧增加横向操作区，放置“小游戏”和现有“分类管理”按钮；小游戏按钮调用 `router.push('/snake')`。两个按钮都保持至少 44 像素触控高度，标题区域继续使用 `flex: 1` 和文本截断。

在 `_layout.tsx` 注册：

```tsx
<Stack.Screen name="snake" options={{ title: '贪吃蛇' }} />
```

- [ ] **Step 4: 运行首页测试和全部 Jest 测试**

Run: `npm test -- --runTestsByPath src/app/__tests__/index.test.tsx`

Expected: PASS。

Run: `npm test`

Expected: PASS，原有备忘录测试和所有贪吃蛇测试全部通过。

- [ ] **Step 5: 运行静态检查**

Run: `npm run typecheck`

Expected: PASS，无 TypeScript 错误。

Run: `npm run lint`

Expected: PASS，无 ESLint 错误。

- [ ] **Step 6: 启动 Expo Web 并手动验收**

Run: `npm run web -- --port 8082`

Expected: Expo 开发服务器成功启动并输出本地 URL。检查首页入口、开始、四向滑动、暂停、后台暂停、逐步加速、碰墙、自撞、重新开始和刷新后的最高分。

- [ ] **Step 7: 记录人工验收结果**

在 `docs/testing/manual-acceptance.md` 增加“贪吃蛇小游戏”小节，记录测试日期、环境、通过项和仍需真机确认的触摸手势项目。

- [ ] **Step 8: 提交接入与验收记录**

```bash
git add src/app/index.tsx src/app/__tests__/index.test.tsx src/app/_layout.tsx docs/testing/manual-acceptance.md
git commit -m "feat: integrate snake game"
```
