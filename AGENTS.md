# AGENTS.md — Vein Breaker

> 本项目的一页契约。任何 AI 会话开始前必须先读本文件。
> 当前状态：**Web 架构重启（阶段一准备：Saltline 架构保真拆分 → Vein Breaker 肉鸽挖矿改造）**。
> 过去的 Rust/Bevy/Avian 实现已完整归档在分支 `archive/rust-bevy` 与标签 `backup/rust-bevy-final`。

## 1. 项目定位

第一人称射击采矿 Roguelite（WebGL2 网页版）：在坍塌矿脉里用电磁凿岩枪打碎矿层、磁吸回收矿石，并在氧气耗尽前决定"再挖一块还是撤离"。

- **架构迁移与拆分总计划：[docs/web-migration-plan.md](docs/web-migration-plan.md)**（优先阅读）
- 制作路线图与内容预算：[docs/roadmap.md](docs/roadmap.md)
- 设计文档（愿景 / 角色）：[docs/design/00-vision.md](docs/design/00-vision.md)、[docs/design/01-character.md](docs/design/01-character.md)
- 参考拆解与视觉差距分析：[docs/research/saltline-teardown.md](docs/research/saltline-teardown.md)、[docs/research/visual-gap.md](docs/research/visual-gap.md)
- 技能库：[docs/skills.md](docs/skills.md)

## 1.1 核心开发原则

1. **两阶段推进，不跳步**：
   - **阶段一（保真拆分）**：在保持 100% 画面、手感、音频效果的前提下，将 `reference/saltline-fable-5.2/index.html` 拆分为 `Vite + Three.js r180` 模块化工程，每波拆解必须通过 Playwright 视觉对比门禁。
   - **阶段二（Vein Breaker 改造）**：基于模块化工程落地矿洞氛围、可破坏矿脉、凿岩枪、氧气/背包/电梯闭环、局间升级与矿洞敌人，严格回溯 [00-vision.md](docs/design/00-vision.md) 三条支柱。
2. **内容先行**：任何新增玩法系统先对表 `docs/design/` 文档与三条支柱（取矿即战斗 / 氧气决定故事 / 矿洞是叙述者）。
3. **版本锁定**：Three.js 精确锁定 **`0.180.0`**（与参考包 `M2 = "180"` 一致），禁止擅自升级大版本，以免破坏 `ShaderChunk` 与 `onBeforeCompile` 补丁注入点。
4. **合规边界**：`reference/` 仅作本地离线研究（已 gitignore，禁止提交到仓库）；阶段二必须 100% 替换为 Vein Breaker 原创内容，并在公开发布前完成底层模块洁净重写。

## 2. 技术栈（目标）

| 依赖 | 版本 / 选型 | 说明 |
|---|---|---|
| 运行时 | 浏览器 WebGL2 + WebAudio | 桌面优先，兼顾触屏与手柄 |
| 3D 引擎 | `three@0.180.0` | 精确匹配参考内核 `M2 = "180"` |
| 构建工具 | `Vite` | ESM 热更新；发布可选 `vite-plugin-singlefile` |
| 回归测试 | `playwright-core` + Chrome | 自动化截图与像素回归（`?seed=4207&dt=0.016667&noaudio=1`） |

## 3. 常用命令（阶段一搭建后生效）

```powershell
npm run dev          # Vite 本地开发服务器
npm run build        # 生产构建到 dist/
npm run verify       # 运行 Playwright 视觉基线与 E2E 检查
```

在 `package.json` 尚未初始化前，可通过本地静态服务器运行参考原版：

```powershell
python -m http.server 8731 -d reference/saltline-fable-5.2
```

## 4. 目标目录约定

```
src/
  main.js            启动器、主循环、?show= 展台路由、?bench=1 面板
  core/              常量、质量档位、事件总线、PRNG、几何工具、降级桩
  render/            WebGL2 渲染器、PMREM、天空/PCSS/后处理 Shader
  mats/              程序化纹理与 onBeforeCompile 表面补丁
  physics/           空间哈希、AABB/胶囊碰撞、射线检测
  props/             程序化 3D 道具与第一人称手部几何
  level/             关卡结构与房间生成（阶段二接入）
  backdrop/          远景环境
  ground/            湿表面、反射水洼/水面
  fx/                实例化粒子（滴水、粉尘、曳光、碎屑）
  audio/             OfflineAudioContext 合成器、5 总线、IR 混响、动态音乐
  input/             键鼠（Pointer Lock）/ 手柄 / 触屏输入
  player/            FPS 移动、跳跃、head-bob、后坐、震屏
  combat/            命中箱与伤害分发
  weapon/            程序化武器模型、弹簧姿态、热量/射击系统
  mining/            （阶段二新增）矿脉簇、破坏材质档位、磁吸矿石
  enemies/           程序化骨骼、AI、S1 敌人与环境威胁
  ui/                CSS、HUD、菜单与设置面板
  game/              状态机、氧气/背包/撤离循环、局间升级、无线电调度
tools/               Playwright 自动化视觉对比与基准脚本
docs/                设计文档、架构规划、研究笔记
reference/           本地参考资料（已 gitignore，禁止修改或提交）
```

## 5. 代码与工程约定

- 单文件建议 ≤ 400 行，按职责拆清，禁止跨模块互相修改内部状态，跨模块通信统一走 `ctx` 上下文与 `events` 总线。
- 表现层与游戏规则解耦；热路径（主循环 `update`）避免每帧分配大量 `Vector3` / `Matrix4` / 临时对象，复用模块级缓冲变量。
- 所有自定义 GLSL 必须通过真实无头浏览器渲染检查（`window.__errors.length === 0`），禁止只做静态语法检查就宣称完成。
- 矿砖/道具材质按状态档位复用，禁止为单个实例创建独立 `MeshStandardMaterial` 与着色器程序。

## 6. 完成定义（DoD）

1. 无控制台错误与未捕获异常（`window.__errors.length === 0`）；
2. 生产构建（`npm run build`）通过；
3. 视觉与交互改动需通过 Playwright 截图对比或实机浏览器渲染验证（附对比结果）；
4. 阶段一的每一波拆分必须保证 `?show=` 展台与固定机位像素差异 < 1%；
5. 更新受影响的文档与阶段检查表。

## 7. 禁止

- 修改或提交 `reference/` 下的参考文件；
- 未经视觉回归验证就宣称拆分步骤完成；
- 擅自升级 Three.js 主版本导致 `ShaderChunk` 注入失效；
- 将构建产物（`dist/`、`node_modules/`、`tools/shots/`）提交到 Git。
