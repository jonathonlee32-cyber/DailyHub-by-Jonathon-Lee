# DailyHub v0.0.5 (Tauri 2.0)

> 面向**厦门大学信息学院（AI 与计算机大类）**学生的本地优先（Local-First）个人科研与事务工作台。
> v0.0.5 基于 **Tauri 2.0** 跨平台原生架构：支持 **Windows 独立桌面窗口**与 **Android 独立 App**（支持领域与项目/课题自由增删、精简无重复导航、待办完成过渡动画与撤销、状态栏安全区、系统返回键逐级返回、自动跟随系统深浅色模式）。

---

## v0.0.2 重构亮点

- **Tauri 2.0 独立桌面窗口**：基于 Rust + 系统原生 WebView2，双击直接以独立桌面应用窗口打开，发布者元信息内置为 `Jonathon Lee`，包体积轻量（约 5~10 MB）。
- **原生文件 / 文件夹选择对话框**：新增项目目录、任务工作入口、待读论文 PDF 时，可直接点击 **「选择」** 呼出系统文件选择框，不再需要手动复制路径。
- **Android 移动端就绪**：内置 Tauri 2.0 `mobile_entry_point` 与移动端响应式抽屉导航，支持通过 `tauri android build` 或 GitHub Actions 编译独立 `.apk`。
- **云端同步原生化**：Rust 后端内置标准 REST 云同步协议（`PUT`/`GET`），桌面端与 Android 端共享同一套数据格式。

---

## 核心功能

1. **统一分层信息架构**
   - `领域 Area` → `项目 Project` → `里程碑 Milestone` → `任务 Task` → `子任务 Subtask`
   - 预置 6 大厦大专属领域：科研与课题、课程与专业（AI与计算机大类）、开源鸿蒙技术俱乐部（财务负责人）、艺术团翔安分团综合部（行政工作）、翔安校区学生交响乐团（指挥与活动安排）、日常与杂务（报销/盖章）。
2. **一键直达“工作入口”**：网页链接、本地 PDF、本地文件夹直接调用系统默认应用打开。
3. **经验卡 / 流程卡（Playbook）与标签联动**：新建/查看任务选中标签时自动浮现对应注意事项清单。
4. **独立提示词库（Prompt）**：自定义常用提示词，与任务联动并支持一键复制。
5. **日历视图 & DDL 倒计时**：月历按领域颜色展示任务与会议/活动 DDL，右侧固定当日详情面板。
6. **待读论文 & 临时 Idea 池**：论文阅读状态跟踪、PDF 一键阅读、灵感一键转任务。

---

## 构建与运行指南

### 1. 自动构建（推荐：GitHub Actions 一键出 Windows `.exe` 与 Android `.apk`）
仓库已配置 `.github/workflows/build-tauri.yml`。每次推送到 `main`（或在 GitHub 仓库 **Actions** 页面手动点击 **Run workflow**），云端会自动构建并产出：
- **Windows x64**：独立 `dailyhub.exe` 与中文 NSIS 安装包（发布者：`Jonathon Lee`）
- **Android arm64**：独立 `.apk` 安装包

### 2. 本地桌面端开发与编译（Windows / Linux / macOS）
前置依赖：Node.js v18+、Rust stable（[rustup.rs](https://rustup.rs/)）。

```bash
npm install
# 开发模式（独立窗口热启动）
npm run dev
# 编译生产版独立窗口应用与安装包
npm run build
```

### 3. 本地 Android 编译
前置依赖：Android Studio / Android SDK & NDK、Rust Android targets。

```bash
npm run android:init
npm run android:build
```

### 4. 轻量浏览器预览模式（无需 Rust）
```bash
npm run dev:web
```
浏览器访问 `http://127.0.0.1:3456`。
