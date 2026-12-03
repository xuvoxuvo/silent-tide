# AGENTS.md — LUMENWOOD · 萤林 / Saltline Engine

> 本项目的一页契约。任何 AI 会话开始前必须先读本文件。
> 当前状态：**`LUMENWOOD · 萤林`（`src/games/fe/`，《Ori × Fe》风格北欧荧光折纸林，默认入口）已达 80 分视觉与交互基准线，准备进入正式玩法内容制作；`?game=saltline` 与 `?game=breakwater` 保持完整保留**。
> 过去的 Rust/Bevy/Avian 实现已完整归档在分支 `archive/rust-bevy` 与标签 `backup/rust-bevy-final`。

## 1. 项目定位

基于可复用 WebGL2 HDR 通用引擎（`src/engine/`），打造 **《Ori × Fe》风格北欧荧光折纸林（`LUMENWOOD · 萤林`，`src/games/fe/`）** 高完成度可玩体验。

- **当前美术复盘与 80→95 分完成度手册（优先阅读）：[docs/design/lumenwood-retrospective.md](docs/design/lumenwood-retrospective.md)**
- 设计变更日志：[docs/design/CHANGELOG.md](docs/design/CHANGELOG.md)
- 架构迁移与拆分总计划：[docs/web-migration-plan.md](docs/web-migration-plan.md)
- 过往探索归档：Breakwater-09（[docs/design/breakwater-09.md](docs/design/breakwater-09.md)）、Vein Breaker 愿景（[docs/design/00-vision.md](docs/design/00-vision.md)）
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

## 3. 常用命令

```powershell
npm run dev          # Vite 本地开发服务器（默认启动 LUMENWOOD · 萤林）
npm run typecheck    # Strict TypeScript 类型检查（allowJs: false）
npm run build        # 生产构建到 dist/（Vite 打包产物，用于预览与静态托管，不提交 Git）
npm run verify:fe    # 运行 LUMENWOOD · 萤林 5 机位实机截图与互动冒烟验证（日常主力门禁）
npm run verify       # 运行 Saltline Playwright 14 项视觉基线（仅修改 src/engine/ 或 src/games/saltline/ 时运行）
npm run verify:bw    # 运行 Breakwater-09 无头渲染截图与双语/交互冒烟测试（?game=breakwater）
```

## 4. 目标目录约定（引擎内核 vs 游戏业务 vs 独立 Shader 资产）

```
src/
  main.ts                  薄入口：挂载 GameDefinition 启动通用引擎
  vite-env.d.ts            Vite `?raw` GLSL 等资源类型声明
  engine/                  游戏无关的可复用 WebGL2 通用引擎（严禁反向 import games/）
    core/                  配置、事件总线、PRNG、几何批处理、降级桩与 GameDefinition 契约
    runtime/               通用启动器 app.ts、?show= 路由、?bench=1、主循环
    render/                WebGL2/HDR 管线、PCSS、后处理 + shaders/*.glsl（18 个着色器）
    materials/             GPU MRT 材质烘焙与湿润/掉漆补丁 + shaders/*.glsl（15 个着色器）
    physics/               0.5m 空间哈希碰撞、A* 导航网格、射线检测
    input/                 键鼠（Pointer Lock）/ 手柄 / 触屏输入
    fps/                   通用第一人称移动控制器与战斗射线结算
    fx/                    零 GC 实例化粒子引擎 + shaders/*.glsl（4 个着色器）
    procedural/            通用造型/雕刻、CAD（cad-core）与骨骼/3-DOF IK（rig-core）+ shaders/*.glsl（5 个）
    audio/                 通用 DSP 内核与 5 总线/双卷积混响运行时（runtime.ts）
    ui/                    通用工业终端样式、HUD 与菜单框架（接收 MenuContentConfig）
  games/
    saltline/              Saltline 具体游戏内容与硬编码资产（阶段二可并行或替换新增 games/vein-breaker/）
      index.ts             Saltline GameDefinition 清单
      shaders/             游戏专属地面/海浪/雨雪/光学瞄具/信标/探照灯 GLSL（22 个着色器）
      props/               36 类码头工业道具与注册表
      level/               港口关卡布局、棚屋室内边界与码头岸线
      backdrop/            远景吊机、货轮与盘旋海鸥
      ground/              湿沥青高度场、水洼反射、Gerstner 海浪与降雨特效
      weapon/              PAC-9 步枪资产（pac9-rifle.ts）与武器控制器
      enemies/             Gull/Hound 单位资产（units.ts）与 AI 状态机
      audio/               Saltline 音效/音乐配方（sfx.ts / music.ts）与目录绑定
      game/                Saltline 主状态机、无线电与任务配置
      config/              菜单文案与默认设置配置（MenuContentConfig）
.agents/
  skills/                  Project skills
  licenses/                第三方 skill 开源许可与声明（awesome-gamedev-agent-skills）
tools/                     Playwright 自动化视觉对比与基准脚本（verify-visual.mjs）
docs/                      设计文档 + GitHub Pages 架构/资产报告站（docs/index.html）
reference/                 本地参考资料（已 gitignore，禁止修改或提交）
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
