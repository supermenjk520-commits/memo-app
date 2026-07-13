# 备忘录

一款使用 React Native 和 Expo 开发的跨平台离线备忘录。无需注册或联网，分类和笔记全部保存在设备本地的 SQLite 数据库中。

[下载 Android 安装包](https://github.com/supermenjk520-commits/memo-app/releases/latest) | [查看源代码](https://github.com/supermenjk520-commits/memo-app)

## 功能

- 新建、查看、编辑和删除纯文本笔记
- 自动记录创建时间和最后修改时间
- 输入停止约 500 毫秒后自动保存
- 使用多个一级分类整理笔记
- 新增、改名和删除普通分类
- 按最后修改时间倒序排列笔记
- 删除笔记或非空分类前进行二次确认
- 数据保存在本机，断网时也能正常使用

其中“未分类”为系统分类，不能改名或删除。标题为空时显示“无标题笔记”，标题和正文均为空时不会创建记录。

当前版本不包含搜索、回收站、图片、富文本、提醒、登录和云同步。

## Android 安装

在 [Releases](https://github.com/supermenjk520-commits/memo-app/releases) 页面下载最新 APK，然后在 Android 手机的文件管理器中打开安装。

系统第一次安装外部 APK 时，可能会提示“禁止安装未知应用”。请按照手机提示，仅允许当前浏览器或文件管理器安装一次，安装完成后可以关闭该权限。

### v1.0.0 安装包

| 项目 | 内容 |
|---|---|
| 文件名 | `memo-app-Android11-arm64-v1.0.0.apk` |
| 应用包名 | `com.memoapp.local` |
| 版本 | `1.0.0` |
| 适用架构 | `arm64-v8a` |
| 文件大小 | 44,240,042 字节 |
| SHA-256 | `ACDE3BC72675031BF40BDB9AE5761B2F63DE9426BC7879FA8A4DFA32F678A408` |

该安装包已在 OnePlus 6（Android 11）上完成安装和核心功能测试。它只适用于 ARM64 Android 设备，不能安装到 iPhone。

## 技术栈

- React Native 0.86
- Expo SDK 57
- TypeScript
- Expo Router
- `expo-sqlite`
- Jest
- React Native Testing Library

选择 Expo 是因为同一套 TypeScript 代码可以支持 Android 和 iOS，Windows 也能完成日常开发。`expo-sqlite` 用于持久保存本地数据，Expo Router 负责页面路由。

## 本地开发

需要安装 Node.js 和 npm。项目验证时使用的版本为 Node.js `22.20.0`、npm `10.9.3`。

```bash
git clone https://github.com/supermenjk520-commits/memo-app.git
cd memo-app
npm install
npm start
```

启动后可以使用 Expo Go 扫码调试，也可以运行以下命令：

```bash
npm run android
npm run ios
npm run web
```

Windows 不能运行 iOS 模拟器。iPhone 本地构建通常需要 macOS 和 Xcode，也可以使用 EAS Build 云端构建。

## 测试

```bash
npm test
npm run typecheck
npm run lint
npx expo-doctor
```

v1.0.0 发布前的验证结果：

- Jest：10 个测试套件、137 项测试全部通过
- TypeScript 类型检查通过
- ESLint 检查通过
- Expo Doctor 20/20 项检查通过
- OnePlus 6（Android 11）真机核心流程通过
- 断网冷启动和本地数据持久化通过

真机测试覆盖分类和笔记的新增、修改、删除，500 毫秒自动保存，重启后的数据持久化，删除确认以及分类级联删除。

## 项目结构

```text
src/
  app/                    Expo Router 页面
  components/             通用界面组件
  db/                     SQLite 初始化和数据访问
  features/categories/    分类功能
  features/notes/         笔记功能
  hooks/                  自动保存等复用逻辑
  theme/                  颜色、间距和字体
assets/                   应用图标和启动资源
docs/testing/             手动验收记录
```

页面不会直接执行 SQL，所有数据库操作都通过 `src/db/repository.ts` 中的数据访问接口完成。

## 数据库

应用启动时会开启 SQLite 外键约束，并自动创建系统分类“未分类”。

### `categories`

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | INTEGER | 自增主键 |
| `name` | TEXT | 唯一的分类名称 |
| `is_system` | INTEGER | 是否为系统分类 |
| `created_at` | INTEGER | Unix 毫秒时间戳 |

### `notes`

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | INTEGER | 自增主键 |
| `category_id` | INTEGER | 所属分类外键 |
| `title` | TEXT | 笔记标题 |
| `content` | TEXT | 纯文本正文 |
| `created_at` | INTEGER | Unix 毫秒时间戳 |
| `updated_at` | INTEGER | Unix 毫秒时间戳 |

删除普通分类时，其所属笔记会通过外键级联删除。

## 已知限制

- v1.0.0 的 APK 仅提供 Android ARM64 版本
- iPhone 真机安装和界面适配尚未完成最终验证
- Android 第三方输入法和系统超大字体仍需补充测试
- 数据只保存在当前设备，卸载应用会同时删除本地数据

## 版本

当前版本：`v1.0.0`

详细测试记录见 [docs/testing/manual-acceptance.md](docs/testing/manual-acceptance.md)。
