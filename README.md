# Vein Breaker

第一人称射击采矿 Roguelite（WebGL2 网页版）：在坍塌的矿脉里用电磁凿岩枪打碎矿层、磁吸回收矿石，并在氧气耗尽前决定"再挖一块还是撤离"。

- **技术路线**：`Vite`（`vite.config.ts`）+ `TypeScript`（`strict: true, allowJs: false`，严格划分可复用通用引擎 `src/engine/` 与 Saltline 游戏业务 `src/games/saltline/`，并抽离全量 **64** 个独立 `.glsl` 着色器）+ `Three.js r180` + `WebGL2`
- **交互式架构报告站（GitHub Pages 就绪）**：直接打开 [docs/index.html](docs/index.html)（支持 `file://` 离线或部署 GitHub Pages `/docs` 目录浏览），内置 **渲染与高完成度报告**、**零外部资产模型与声音揭秘**、**全量 Strict TS 重构与引擎/游戏/Shader 解耦总览**。
- **当前状态**：**阶段一保真拆分 & 通用引擎/游戏解耦 & GLSL 抽离完成**（`tsc --noEmit` + `vite build` 132 模块 + Playwright 13 项视觉基线与 `gameplay-smoke` 全通过，准备进入阶段二 Vein Breaker 垂直切片设计）
- **历史备份**：原 Rust + Bevy 0.20 + Avian 0.8 原型已完整归档于分支 `archive/rust-bevy`（标签 `backup/rust-bevy-final`）

## 核心文档导航

| 文件 | 作用 |
|---|---|
| [docs/index.html](docs/index.html) | **GitHub Pages 交互式技术报告中心**：含 [01 渲染与完成度](docs/reports/rendering-polish.html)、[02 零资产模型与声音](docs/reports/procedural-assets.html)、[03 TS 迁移 Q&A](docs/reports/engineering-qa.html) |
| [docs/architecture.md](docs/architecture.md) | 工程模块化架构速查与改造切入点地图 |
| [docs/web-migration-plan.md](docs/web-migration-plan.md) | **总计划书**：Saltline 21 模块拆解映射、五波保真拆分与 Vein Breaker 改造路线 |
| [AGENTS.md](AGENTS.md) | AI 与工程协作契约（技术选型锁定、目录约定、DoD） |
| [docs/roadmap.md](docs/roadmap.md) | 制作路线图、范围阶梯与 Gate 标准 |
| [docs/design/00-vision.md](docs/design/00-vision.md) | 游戏愿景与三条支柱（取矿即战斗 / 氧气决定故事 / 矿洞是叙述者） |
| [docs/design/01-character.md](docs/design/01-character.md) | 角色设定（Mole & Mara）、氧气/热量/背包资源与 12 种敌人定位 |
| [docs/research/saltline-teardown.md](docs/research/saltline-teardown.md) | 参考作品的渲染管线、手感常量与音频总线拆解 |

## 两阶段推进路线

1. **阶段一（保真拆分）**：以 `Three.js 0.180.0` 为基座，将参考单文件架构拆分为可维护的 ES 模块工程，并以 Playwright 像素回归门禁确保画面、手感与音频 100% 还原。
2. **阶段二（Vein Breaker 改造）**：保留 HDR 光影、湿表面与工业 HUD 质感，全面替换为矿洞场景、可破坏矿脉与磁吸回收、电磁凿岩枪（积热/扫描/炸药）、6:00 氧气下潜闭环、10 节点升级与矿洞敌人。

## 如何找回旧版 Rust 原型

如需查看或运行早期的 Rust/Bevy 版本：

```powershell
git checkout archive/rust-bevy
cargo run --offline
```
