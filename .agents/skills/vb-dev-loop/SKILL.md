---
name: vb-dev-loop
description: Vein Breaker 的标准开发循环——一页 spec、一个垂直切片、四级自动验证、回写文档。在本仓库实现功能、修 bug 或调数值时使用。
whenToUse: 用户要求在本仓库新增功能、修复缺陷、调整玩法数值，或你即将修改 src/ 下的代码时。
---

# Vein Breaker 开发循环

本仓库是单人主导 + AI 实现的 WebGL2 第一人称射击采矿 Roguelite 项目。目标不是"一次写对"，而是**每轮都小、可验证、可回滚**。

## 何时使用

- 新增一个玩法功能
- 修复一个可复现的 bug
- 调整数值/关卡/渲染着色器
- 重构某个引擎子系统或游戏模块

不适用：纯文档修改、纯调研（那些不需要 spec 与构建测试）。

## 前置检查（30 秒）

1. 读根目录 `AGENTS.md`（技术栈、目录约定、禁止项）。
2. 读 `docs/architecture.md` 的相关章节，分清改动属于通用引擎 `src/engine/` 还是具体游戏 `src/games/<name>/`。
3. 严守版本与分层边界：**Three.js 精确锁定 `0.180.0`**，`src/engine/` 内禁止任何指向 `src/games/` 的依赖。

## 六步

### 1. Spec（1 页）

复制 `docs/specs/000-template.md` 为 `docs/specs/NNN-<slug>.md`，填：
目标（玩家感受）、规则、数据接口、验收标准、非目标、风险。

验收标准必须写成"给定…当…则…"，否则无法验证。

### 2. Plan（5 行）

在回复里列出：

```
将改：
- src/engine/<subsystem>/...（通用引擎能力）
- src/games/vein-breaker/...（业务玩法与配置）
测试：
- npm run typecheck（tsc --noEmit）
- npm run build && npm run verify（Playwright 截图/冒烟验证）
不做：<越界项>
```

跨 3 个以上子系统时，先停下来把任务拆小。

### 3. Implement

- 一次只做一个垂直切片，单文件建议 ≤ 400 行；
- 通用渲染、材质、物理、输入、音频 DSP、CAD/骨骼内核放 `src/engine/`；
- 具体游戏的模型配方、贴图配色、音效曲目、关卡、文案、规则放 `src/games/<game>/`；
- 独立 GLSL 代码放入 `*.glsl`（`*.vert.glsl` / `*.frag.glsl` / `*.chunk.glsl`），使用 `?raw` 导入；
- 跨模块通信统一走 `ctx` 上下文与 `events` 总线，避免热路径 `update` 产生大量临时对象分配。

### 4. Verify（按阶梯，不许跳）

```powershell
npm run typecheck
npm run build
npm run verify
```

- L0（静态类型）：`tsc --noEmit`（`"strict": true, "allowJs": false`）零错误；
- L1（生产打包）：`vite build` 零错误；
- L2（浏览器真实渲染与冒烟）：`npm run verify`（Playwright Chrome + `?seed=4207&dt=0.016667&noaudio=1`），要求 `err=0`、`diffPct < 1.0%` 与 `gameplay-smoke` 通过；
- 凡改动 GLSL 着色器，必须在真实无头浏览器渲染中验证（`window.__errors.length === 0`），严禁只做静态语法检查。

### 5. Record

| 发生了什么 | 写到哪里 |
|---|---|
| 新的引擎约束/渲染机制 | `docs/architecture.md` |
| 新的数值/设计契约 | `docs/design/` 与对应 config `.ts` |
| 改了开发约定 | `AGENTS.md` |
| 功能完成 | 更新 spec 验收清单与 `docs/reports/` |

**不写 = 下一轮重踩。**

### 6. Report

给用户的回复里包含：

- 做了什么（1–3 行）
- 怎么验证的（贴命令与真实输出）
- 没做什么 / 已知问题
- 需要人拍板的事

## 硬规则

- 未通过 `typecheck` / `build` / `verify` 的代码，不许说"完成"。
- 禁止修改或提交 `reference/` 下的参考文件。
- 禁止擅自升级 `three@0.180.0` 主版本（会破坏 `ShaderChunk` 与 `onBeforeCompile` 注入锚点）。
- 禁止在 `src/engine/` 中导入 `src/games/` 下的任何模块。
- 禁止使用 `@ts-nocheck` 或向 `src/` 引入 `.js` 源码文件。
- 禁止将构建产物（`dist/`、`node_modules/`、`.vite/`、`tools/shots/`）提交到 Git。
