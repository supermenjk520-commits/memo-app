# 备忘录 APP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建并验证一款支持 Android 与 iPhone 的 Expo 离线备忘录 APP。

**Architecture:** Expo Router 管理首页与编辑页路由，功能代码按分类和笔记拆分，页面只调用 `src/db` 暴露的数据访问接口。SQLite 保存全部数据，自动保存 hook 负责 500 毫秒防抖和离开页面前的最终保存。

**Tech Stack:** Expo、React Native、TypeScript、Expo Router、expo-sqlite、Jest、React Native Testing Library、EAS Build

---

### Task 1: 项目骨架

**Files:**
- Create: `app/_layout.tsx`
- Create: `app/index.tsx`
- Create: `app/note/[id].tsx`
- Modify: `package.json`
- Modify: `app.json`

- [x] 使用当前 Expo 默认 TypeScript 模板创建项目。
- [x] 安装 `expo-sqlite` 和测试依赖。
- [x] 建立首页、编辑页和 `src` 目录。
- [x] 运行 `npx expo-doctor` 与 TypeScript 检查。
- [x] 启动开发服务器并确认 Metro 能完成打包。
- [x] 更新 README 阶段 1 状态、日期和验证记录。

### Task 2: SQLite 数据层

**Files:**
- Create: `src/db/types.ts`
- Create: `src/db/validation.ts`
- Create: `src/db/database.ts`
- Create: `src/db/repository.ts`
- Test: `src/db/__tests__/validation.test.ts`
- Test: `src/db/__tests__/repository.test.ts`

- [x] 先写分类校验、系统分类保护和空笔记规则的失败测试。
- [x] 实现两张表、外键约束和“未分类”幂等初始化。
- [x] 实现计划中的十个数据访问接口。
- [x] 使用可替换的数据库适配边界测试 SQL 参数和领域行为。
- [x] 运行数据层测试、类型检查和 Expo Doctor。
- [x] 更新 README 阶段 2 状态、日期和验证记录。

### Task 3: 分类管理

**Files:**
- Create: `src/features/categories/CategoryTabs.tsx`
- Create: `src/features/categories/CategoryManager.tsx`
- Create: `src/features/categories/useCategories.ts`
- Test: `src/features/categories/__tests__/CategoryManager.test.tsx`
- Modify: `app/index.tsx`

- [x] 先写分类展示、新增、改名、删除和系统分类保护的失败测试。
- [x] 实现横向分类栏和分类管理模态界面。
- [x] 显示空名称、重复名称和超长名称错误。
- [x] 删除非空分类前显示二次确认。
- [x] 运行相关组件测试与全部回归测试。
- [x] 更新 README 阶段 3 状态、日期和验证记录。

### Task 4: 笔记管理

**Files:**
- Create: `src/features/notes/NoteList.tsx`
- Create: `src/features/notes/NoteListItem.tsx`
- Create: `src/features/notes/NoteEditor.tsx`
- Create: `src/features/notes/useNotes.ts`
- Test: `src/features/notes/__tests__/NoteList.test.tsx`
- Test: `src/features/notes/__tests__/NoteEditor.test.tsx`
- Modify: `app/index.tsx`
- Modify: `app/note/[id].tsx`

- [x] 先写列表排序、无标题显示、新建、编辑和删除确认的失败测试。
- [x] 实现当前分类笔记列表和新建入口。
- [x] 实现编辑页、时间显示与删除操作。
- [x] 确保列表按 `updated_at` 倒序展示。
- [x] 运行相关组件测试与全部回归测试。
- [x] 更新 README 阶段 4 状态、日期和验证记录。

### Task 5: 自动保存

**Files:**
- Create: `src/hooks/useAutoSave.ts`
- Create: `src/hooks/__tests__/useAutoSave.test.tsx`
- Modify: `src/features/notes/NoteEditor.tsx`

- [x] 使用假定时器先写 500 毫秒防抖保存的失败测试。
- [x] 写离开页面立即保存、空白笔记不保存和创建时间不变的失败测试。
- [x] 实现自动保存 hook 和编辑页接入。
- [x] 运行 hook、编辑器和全部回归测试。
- [x] 更新 README 阶段 5 状态、日期和验证记录。

### Task 6: 界面适配

**Files:**
- Create: `src/theme/index.ts`
- Modify: `app/_layout.tsx`
- Modify: `app/index.tsx`
- Modify: `src/features/categories/CategoryTabs.tsx`
- Modify: `src/features/notes/NoteEditor.tsx`

- [x] 接入安全区域、键盘避让、稳定尺寸和长文本截断。
- [x] 检查 Android 与 iPhone 常见视口。
- [x] 检查分类横向滚动、按钮重叠和空状态。
- [x] 运行组件测试、类型检查和视觉检查。
- [x] 更新 README 阶段 6 状态、日期和验证记录。

### Task 7: 测试与验收

**Files:**
- Create: `docs/testing/manual-acceptance.md`
- Modify: `README.md`

- [x] 运行全部 Jest 测试并记录通过数量。
- [x] 运行 TypeScript、Lint 和 Expo Doctor。
- [x] 按测试计划逐项执行可在当前环境完成的核心流程。
- [x] 记录断网、真机和平台相关的人工验收步骤。
- [x] 完整验证未发现需要修复的代码问题。
- [x] 更新 README 阶段 7 状态、日期和验证记录。

### Task 8: 真机安装文档

**Files:**
- Create: `eas.json`
- Create: `docs/build/android.md`
- Create: `docs/build/ios.md`
- Modify: `README.md`

- [ ] 配置开发、预览和生产构建 profile。
- [ ] 写明 Expo Go 局域网调试步骤。
- [ ] 写明 Android APK/AAB 构建和安装步骤。
- [ ] 写明 iPhone Expo Go、设备注册和 EAS 远程构建步骤。
- [ ] 核对命令与当前项目配置一致。
- [ ] 更新 README 阶段 8 状态、日期、已知限制和最终记录。
