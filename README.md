<div align="center">

# 无声之潮 · The Silent Tide

**全程第一人称的沉浸叙事解谜游戏 · 可复用 WebGL2 HDR 引擎**

*孤身行走在广袤的大地，遵循梦境的指示和内心的答案，在世纪之末敲响黄金之钟。*

![《无声之潮》序章标题画面](docs/assets/silent-tide-title.png)

**当前可玩：序章·梦 → 第一章·起点**　｜　`npm run dev` 即刻步入梦境

</div>

---

## 这是什么

《无声之潮》（项目代号 `silent-tide`）是一款以 **3D 空间浮空诗句** 代替传统对话框的第一人称叙事解谜游戏。玩家不带武器、没有任务清单，只靠观察、聆听与两段极简交互，走过 8 章旅程，最终在世纪之末敲响黄金之钟。

项目建立在 `src/engine/` 这套与游戏无关的通用引擎之上：HDR 渲染、体积雾与极光、平面镜面水、程序化生态、空间哈希碰撞、5 总线音频与工业终端 UI 全部可被不同 `GameDefinition` 复用。《无声之潮》是默认入口，也是当前主要制作线。

- **无 UI 叙事**：诗句以 SDF 3D 文字锚定在林间、湖面与石柱之间，走近浮现，读罢化为星尘消散。
- **双核心交互**：`轻唤·唤鱼（Echo）` 与 `沉息·听鱼（Pulse）`，一个向外发声，一个向内聆听。
- **无缝章节**：GSAP 白光过场 + XState 章节状态机，序章与第一章共享同一套运行时，随时用 `1` / `2` 往返。
- **中英双语**：启动时自动检测语言，主菜单内可实时切换 `zh-CN` / `en`。

## 当前可玩内容

| 章节 | 场景 | 本章体验 | 状态 |
|---|---|---|---|
| **序章·梦** | 星夜心海浅湖 · 银白巨树 · 极光 | 学习「轻唤」：唤出白色光鱼，点亮并升起水底沉石，踏石走到湖心；触碰巨树后，光鱼群飞向北方的金色尖峰，白光转入第一章 | ✅ 可玩 |
| **第一章·起点** | 晨雾鱼尾村落 · 木屋 · 静默村民 · 枯藤石拱门 | 学习「沉息」：聆听地下巨鱼的心跳，显露三条银蓝鱼脉；循脉穿过后巷、跃过断墙，在古拱门前轻唤点亮符文，踏出村口 | ✅ 可玩 |

序章与第一章已构成完整闭环：`序章通关 → 2.2s 光鱼北飞演出 → 白光过场 → 第一章 → 第一章完成提示`。第二章·黑暗森林起为已评审关卡设计，等待按序制作。

### 实机画面

以下画面由 `npm run verify:tide` 在无头 Chrome / WebGL2 中固定机位自动采集。

| 序章 · 轻唤沉石 | 第一章 · 晨雾村落 |
|---|---|
| ![序章轻唤](docs/assets/silent-tide-prologue.png) | ![第一章村落](docs/assets/silent-tide-ch1-village.png) |

## 玩法与操作

| 输入 | 动作 | 说明 |
|---|---|---|
| `W A S D` / `Shift` | 漫步 / 轻快奔跑 | 桌面端 Pointer Lock 第一人称移动 |
| `鼠标` | 环顾 | — |
| `Space` | 跳跃 | 跨越踏脚石、`2.2m` 断墙与村口地形 |
| `左键` / `E` | **轻唤 · 唤鱼（Echo）** | 释放青金声波，唤出白色光鱼；唤醒沉石、点亮符文与隐藏机关 |
| `长按 右键` / `Q` | **沉息 · 听鱼（Pulse）** | 压暗环境光，聆听巨鱼心跳，短暂显露肉眼不可见的银蓝鱼脉 |
| `1` / `2` | 切换章节 | 随时进入「序章·梦」或「第一章·起点」 |
| `F` | 纯净观景 | 隐藏提示条与准星，只留世界与诗 |
| `Esc` | 暂停 / 返回 | 打开暂停菜单，可继续、重开或回到标题 |

## 技术栈

| 层 | 选型 | 说明 |
|---|---|---|
| 运行时 | 浏览器 `WebGL2` + `WebAudio` | 桌面优先；输入层同时保留手柄与触屏适配 |
| 渲染 | `three@0.180.0`（精确锁定） | 自定义 HDR 管线、PCSS 软阴影、Bayer 抖动、平面镜面水与体积光 |
| 语言 / 构建 | `TypeScript`（`strict`，`allowJs: false`）+ `Vite` | ESM 热更新；生产构建输出 `dist/` |
| 自动化 | `playwright-core` + 本机 Chrome | 固定机位截图、像素回归与全解谜冒烟 |

### 9 个开源生态库各司其职

| 库 | 在本项目中的角色 |
|---|---|
| `miniplex` | ECS 世界：光鱼、粒子、可交互物与章节实体 |
| `xstate` v5 | 章节 / 谜题进度状态机，驱动 HUD 与章节切换 |
| `mitt` | 游戏内事件总线：谜题进度、章节完成、i18n 变更 |
| `gsap` | 白光切章、标题卡、提示 Toast 与镜头演出时间轴 |
| `troika-three-text` | 3D SDF 浮空诗句与字幕 |
| `simplex-noise` | 地形、雾与生态分布的确定性噪声 |
| `three-mesh-bvh` | 复杂几何的空间碰撞加速与射线查询 |
| `@dgreenheck/ez-tree` | 程序化分叉树骨架（银白巨树 / 森林），再经统一折纸荧光着色器覆写 |
| `yuka` | 白色光鱼群的 Boids 集群行为 |

> 版本契约：Three.js 固定 `0.180.0`，不擅自升级大版本，以免破坏 `ShaderChunk` 与 `onBeforeCompile` 补丁注入点。

## 工程结构

```text
silent-tide/
├─ src/
│  ├─ main.ts                 薄入口：选择 GameDefinition 并启动通用引擎
│  ├─ engine/                 游戏无关的可复用 WebGL2 引擎（严禁反向 import games/）
│  │  ├─ core/                配置、事件总线、PRNG、几何批处理、GameDefinition 契约
│  │  ├─ runtime/             启动器、?show= / ?bench=1 路由与主循环
│  │  ├─ render/              WebGL2 / HDR 管线、PCSS、后处理与 GLSL
│  │  ├─ materials/           MRT 材质烘焙、湿润与掉漆补丁
│  │  ├─ physics/             空间哈希碰撞、A* 导航、射线检测
│  │  ├─ input/               键鼠 / 手柄 / 触屏
│  │  ├─ fps/                 第一人称移动控制器
│  │  ├─ fx/                  零 GC 实例化粒子
│  │  ├─ procedural/          造型 / 雕刻 / CAD / IK
│  │  ├─ audio/               DSP 内核、5 总线与双卷积混响
│  │  └─ ui/                  工业终端样式、HUD 与菜单框架
│  └─ games/
│     ├─ silent-tide/         《无声之潮》游戏业务（默认入口）
│     │  ├─ chapters/         序章·梦、第一章·起点与 8 章统一契约
│     │  ├─ config/           中英诗性文案与菜单内容
│     │  ├─ core/             ECS、状态机、事件、噪声与着色器覆写
│     │  ├─ game/             主流程、HUD、演出与 Playwright 验证钩子
│     │  ├─ level/            关卡装配、切章与清理
│     │  ├─ props/            村落折纸道具
│     │  └─ systems/          呼吸 / 光鱼群 / 诗句 / 触觉生态
│     ├─ fe/                  LUMENWOOD · 萤林 80 分美术基准（?game=fe）
│     ├─ saltline/            Saltline 回归基线（?game=saltline）
│     └─ breakwater/          Breakwater-09（?game=breakwater）
├─ docs/                      设计文档 + GitHub Pages 文档站
├─ tools/                     Playwright 截图、像素回归与冒烟脚本
├─ .agents/                   项目 skills 与第三方许可
└─ reference/                 本地离线研究资料（已 gitignore，不提交）
```

**架构边界**：`src/engine/` 只暴露 `GameDefinition` 契约，不感知任何具体游戏；所有游戏内容、关卡与叙事都留在 `src/games/<game>/`。跨模块通信统一走 `ctx` 上下文与 `events` 总线，表现层与规则解耦。

## 快速开始

需要 Node.js（建议使用当前 LTS）与 npm，以及支持 WebGL2 的现代浏览器。

```bash
git clone https://github.com/xuvoxuvo/silent-tide.git
cd silent-tide
npm install
npm run dev
```

打开 <http://localhost:8732>，点击「步入梦境」即可开始。

### 常用命令

| 命令 | 作用 |
|---|---|
| `npm run dev` | 启动 Vite 开发服务器（默认进入《无声之潮》） |
| `npm run typecheck` | Strict TypeScript 全量类型检查 |
| `npm run build` | 生产构建到 `dist/`（不提交 Git） |
| `npm run verify:tide` | **主力门禁**：6 机位实机截图 + 序章 / 第一章全解谜冒烟 |
| `npm run verify:fe` | LUMENWOOD · 萤林 5 机位与互动冒烟（`?game=fe`） |
| `npm run verify` | Saltline 14 项视觉基线（仅改引擎或 `saltline/` 时运行） |
| `npm run verify:bw` | Breakwater-09 渲染、双语与交互冒烟 |

> `verify:*` 针对已构建的 `dist/` 运行，请先执行 `npm run build`。脚本默认读取 Windows 版 Chrome 路径，其他平台请修改 `tools/verify-*.mjs` 顶部的 `CHROME_PATH`。

## 八章路线

严格按叙事弧线顺序推进，先以可玩原型验证手感，再进入下一章。

| # | 章节 | 核心场景 / 机制 | 状态 |
|---|---|---|---|
| 0 | **序章·梦** | 星夜心海浅湖；教学 `轻唤·唤鱼` | ✅ 可玩 |
| 1 | **第一章·起点** | 晨雾鱼尾村落；教学 `沉息·听鱼`，鱼脉引路与古拱门 | ✅ 可玩 |
| 2 | 第二章·黑暗森林 | 黯淡背脊林；光鱼驱暗、绕开寂静者 | 设计完成 |
| 3 | 第三章·断桥 | 肋骨月湖；真实倒影谜题与安全断口 | 设计完成 |
| 4 | 第四章·沙海 | 干涸鲸砂海；鱼息热流与航标 | 设计完成 |
| 5 | 第五章·山路 | 隆起的鱼背绝壁；鱼息节拍攀爬 | 设计完成 |
| 6 | 第六章·神庙 | 鱼首骨穹顶；回声探路 | 设计完成 |
| 7 | 第七章·黄金钟 | 额顶悬崖；敲钟苏醒 | 设计完成 |

完整关卡布局、玩家度量、情绪曲线与逐章解谜流程见 [关卡与叙事设计案](docs/design/silent-tide-level-design.md)。

## 文档导航

| 文档 | 内容 |
|---|---|
| [docs/index.html](docs/index.html) | **GitHub Pages 图文文档总站**，可直接静态托管（`docs/.nojekyll`） |
| [关卡与叙事设计案](docs/design/silent-tide-level-design.md) · [HTML 版](docs/reports/silent-tide-level-design.html) | 8 章关卡、叙事弧线、玩家度量与逐章解谜 |
| [3D 生态调研](docs/research/3d-ecosystem-report.md) · [HTML 版](docs/reports/3d-ecosystem-report.html) | Low-Poly 三方库、CC0 资产与引擎架构选型 |
| [美术复盘与规范](docs/design/lumenwood-retrospective.md) · [HTML 版](docs/reports/art-retrospective.html) | 《Ori × Fe》80→95 分美术复盘与《无声之潮》视觉规范 |
| [设计变更日志](docs/design/CHANGELOG.md) | 立项、定名与各阶段设计决策记录 |
| [架构说明](docs/architecture.md) | 引擎模块速查与改造切入点 |
| [技能库](docs/skills.md) | 项目内可复用的 AI / 工程技能 |
| [AGENTS.md](AGENTS.md) | 一页工程契约：定位、技术锁定、目录约定与 DoD |

## 质量门禁

每次视觉或交互改动需同时满足：

1. 无控制台错误与未捕获异常（`window.__errors.length === 0`）；
2. `npm run build` 与 `npm run typecheck` 通过；
3. 关键改动通过 Playwright 固定机位截图对比或实机渲染验证，并附结果；
4. 新增自定义 GLSL 必须在真实无头浏览器中渲染通过，不能只做语法检查；
5. 同步更新受影响的文档与阶段检查表。

## 历史版本

早期的 Rust + Bevy 0.20 + Avian 0.8 原型已完整归档，不再参与主线构建：

```bash
git checkout archive/rust-bevy   # 或 tag: backup/rust-bevy-final
cargo run --offline
```

## 授权与素材边界

- `reference/` 仅用于本地离线研究，已 gitignore，禁止修改或提交。
- 第三方库与素材遵循各自许可证；对外发布资产优先选用 **MIT / 100% CC0** 资源。
- 引用的商业作品仅作为美术与叙事方法研究，不作为资产来源。

---

<div align="center">

**《无声之潮 · The Silent Tide》**　·　*梦境会告诉你该出发了。*

</div>
