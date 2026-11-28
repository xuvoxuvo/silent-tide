# Vein Breaker Web 架构转型与拆分计划书

> 版本：v1.0（2026-11-28）
> 状态：架构切换已就绪，待执行第一阶段拆分

---

## 0. 架构转向与备份记录

本项目原计划使用 `Rust + Bevy 0.20 + Avian 0.8` 开发第一人称肉鸽采矿射击游戏，并曾尝试在 `crates/saltline_port` 中移植参考作品 `saltline-fable-5.2` 的表现层（参见 [视觉差距分析](research/visual-gap.md)）。经对比，WebGL2 / Three.js 原生方案在程序化着色器、后处理管线、WebAudio 离线合成、DOM/CSS HUD 以及单文件/网页直达分发上具有压倒性的迭代效率与完成度优势，因此决定全面转向 **Web（Vite + Three.js r180 + ES Modules）** 技术栈。

### 备份索引

在清理 Rust 代码之前，已将完整 Rust/Bevy 历史快照永久保存：

| 类型 | 名称 | 指向提交 | 说明 |
|---|---|---|---|
| Git 分支 | `archive/rust-bevy` | `cf7cdf0` | 完整保留 `crates/vb_core`、`crates/vb_game`、`crates/saltline_port` 与旧版 Bevy 文档 |
| Git 标签 | `backup/rust-bevy-final` | `cf7cdf0` | 带附注的永久回溯点（`git checkout archive/rust-bevy` 即可随时恢复或对照） |

当前 `main` 分支已移除 `crates/`、`Cargo.toml`、`Cargo.lock` 及 Bevy 专用文档/旧截图，保留全部游戏设计文档（[00-vision.md](design/00-vision.md)、[01-character.md](design/01-character.md)、[roadmap.md](roadmap.md)）、研究笔记（[saltline-teardown.md](research/saltline-teardown.md)）与技能库。

---

## 1. Saltline Fable 5.2 技术架构全景拆解

参考文件 `reference/saltline-fable-5.2/index.html`（1,423,569 字节，6,193 行；反混淆美化版本 `reference/work/game.pretty.js` 共 50,883 行）之所以能在约 1.4 MB 的体量下达到极高的画面、手感与音频完成度，核心原因在于**零外部二进制资产 + 高度模块化的依赖注入架构**：

1. **零外部模型与贴图**：所有 PBR 粗糙度/法线/锈蚀/沥青水洼均由世界空间噪声与 `onBeforeCompile` 补丁实时生成；武器（PAC-9 约 53,136 三角面 / 13 个部件）、集装箱、吊机、船只与敌人骨骼均由参数化几何构建器生成。
2. **完整 WebGL2 HDR 后处理管线**：自研 `SALTLINE_SKY` 程序化云层与太阳光晕、`SALTLINE_SHADOW` 自定义 PCSS 软阴影（16 taps + 8 blocker taps）、`SALTLINE_POST` 多 Pass 管线（MSAA HDR → 半分辨率 SSAO → 半分辨率体积雾 → 双边上采样 → Motion Blur → 6 级 Karis Bloom + 变形拉丝 → 眼适应 → AgX/ACES 混合色调映射 → 色差/暗角/镜头脏污/颗粒/锐化/FXAA）。
3. **离线程序化音频引擎**：启动时通过 `OfflineAudioContext`（44.1 kHz）合成全部武器/环境/交互 PCM `AudioBuffer`，运行期走 5 条独立总线（`world`、`near`、`amb`、`dry`、`music`）+ 双卷积 IR（室外/棚屋）+ 压缩器 + `tanh` 软削波 + 5 层动态自适应音乐。
4. **上下文依赖注入（`ctx`）与内建 QA 工具链**：所有子系统均通过统一上下文对象 `ctx`（`window.__G`）解耦，且内置 `dr` 降级桩、9 个独立模块展台（`?show=mats|props|level|backdrop|ground|fx|weapon|enemies|render`）、自动性能基准（`?bench=1`）与确定性调试参数（`?seed=...&dt=...&cam=...&shot=1&noaudio=1`）。

### 1.1 原文件模块边界与行号映射表

基于 `reference/saltline-fable-5.2/index.html` 与 `reference/work/game.pretty.js` 的实测边界（Three.js 版本锁定为 `M2 = "180"`）：

| 序号 | 目标模块 | 原文件符号 / 导出块 | 美化版行号范围 | 核心职责 |
|---|---|---|---|---|
| 01 | `index.html` + `ui.css` | DOM / `<style>` | `index.html` L1–347 | CSS `:root` 设计 Token、启动进度页、HUD/菜单/触屏样式 |
| 02 | `three`（外部 npm） | `lt` (`M2 = "180"`) | `game.pretty.js` L1–23820 | esbuild 打包的 Three.js r180 完整内核 |
| 03 | `src/core/` | `oi`、`zy`、`Dy`、`il`、`dr`、`Qi`/`sa` | L23821–24360 | 世界常量、4+1 质量档位、事件总线、确定性 PRNG、几何合并工具、降级桩 |
| 04 | `src/render/` | `Vg` (`create=Hg`, `showcase=sA`) | L24361–26258 | WebGL2 HDR 渲染器、PMREM 室内外探针、`SALTLINE_SKY`、`SALTLINE_SHADOW`、`SALTLINE_POST` |
| 05 | `src/mats/` | `qg` (`create=Gg`, `applyPatch=h3`, `showcase=wA`) | L26259–28373 | 程序化 PBR 纹理库、湿润/流痕/掉漆/锈蚀 `onBeforeCompile` 着色器补丁 |
| 06 | `src/physics/` | `d3` | L28374–28769 | 空间哈希、静态/动态 AABB 碰撞体、玩家胶囊推进与射线检测 |
| 07 | `src/props/` | `$g` (`create=Yg`, `register=_i`, `PROP_SIZES=Gi`, `showcase=AA`) | L28770–34393 | 集装箱、铁丝网、灯杆、油桶、机械道具及第一人称手套几何生成器 |
| 08 | `src/level/` | `cv` (`create=C1`, `showcase=mR`) | L34394–36449 | 关卡地形与建筑摆放、`interiorBoxes`、3 个继电器目标、撤离点、`cinematicPath` |
| 09 | `src/backdrop/` | `mv` (`create=pv`, `showcase=MR`) | L36450–38269 | 远景巨型吊机、货轮、小艇与天际线剪影 |
| 10 | `src/ground/` | `vv` (`create=O1`, `showcase=BR`) | L38270–39413 | 湿沥青程序化地表、水洼平面反射与 mip 模糊、Gerstner 海面波浪 |
| 11 | `src/fx/` | `Sv` (`create=Cf`, `showcase=JR`) | L39414–41310 | 实例化雨丝/雨幕、屋檐滴水、水花、弹道曳光、火花与烟尘粒子 |
| 12 | `src/audio/` | `c_` | L41311–44526 | `OfflineAudioContext` 声波合成器、5 总线混音、2 卷积混响、5 层自适应配乐 |
| 13 | `src/input/` | `v_` | L44527–44913 | 键鼠（Pointer Lock）、Gamepad 手柄、触屏虚拟摇杆统一输入层 |
| 14 | `src/player/` | `x_` (`Mt`) | L44914–45190 | 第一人称移动/冲刺/蹲伏/ADS、土狼时间跳跃、head-bob、后坐力分离与三频震屏 |
| 15 | `src/combat/` | `zv` | L45191–45290 | 实体命中箱注册表、射线命中结算、伤害与击杀事件分发 |
| 16 | `src/weapon/` | `Xv` (`create=dm`, `showcase=PC`) | L45291–47572 | 53k 三角面 PAC-9 枪模、三姿态弹簧阻尼动画、扩散/Bloom、换弹、抛壳与湿润 |
| 17 | `src/enemies/` | `ex` (`create=Em`, `TUNE=Ui`, `showcase=VC`) | L47573–49396 | 程序化骨骼系统 `iu`、Gull 飞行无人机与 Hound 四足机器狗建模、动画与 AI |
| 18 | `src/hud/` | `hM` | L49397–49760 | 顶部 2168px 滚动罗盘、目标格、准星/命中标记、受击弧、交互圆环、无线电字幕、地点卡 |
| 19 | `src/menus/` | `pM` | L49761–50064 | `saltline.settings.v1` 持久化设置面板、标题/暂停/控制/死亡/结算界面 |
| 20 | `src/game/` | `mM` | L50065–50572 | 游戏状态机、长按交互与波次触发、无线电对白调度、撤离结算 |
| 21 | `src/main.js` | `QC`、`gM`、`eP` | L50573–50883 | 异步加载器、`?show=` 展台路由、`?bench=1` 性能面板、`requestAnimationFrame` 主循环 |

---

## 2. 阶段一：保真拆分计划（零效果损失模块化）

### 2.1 目标技术栈与工程约束

- **构建工具**：`Vite`（支持原生 ES Module 热更新，开发零打包延迟；发布时可通过 `vite-plugin-singlefile` 一键打回单文件 HTML）。
- **核心引擎**：精确锁定 **`three@0.180.0`**（与原文件 `M2 = "180"` 一致），确保 `ShaderChunk` 与 `onBeforeCompile` 着色器注入点 100% 兼容，杜绝因版本升级引起的 GLSL 编译错误或光影偏移。
- **代码语言**：纯 **JavaScript (ESM) + JSDoc 类型契约**（第一阶段不强行改写为 TypeScript，避免在拆解混淆标识符阶段引入类型体操噪音，保证零语义偏差）。
- **回归测试**：`playwright-core` + 本地 Chrome SwiftShader 无头渲染，构建像素级视觉回归门禁。

### 2.2 目标目录结构

```text
vein-breaker/
  index.html                  # 精简 DOM 壳 + <script type="module" src="/src/main.js">
  package.json                # vite, three@0.180.0, vite-plugin-singlefile(可选), playwright-core
  vite.config.js
  src/
    main.js                   # 启动器、主循环、showcase 路由、bench 面板
    core/
      config.js               # oi 世界边界、zy 质量档位、常量
      events.js               # Dy 事件总线
      rng.js                  # il 确定性 PRNG
      geometry.js             # Qi / sa / By 几何体工具
      stubs.js                # dr 模块安全降级桩
    render/
      index.js                # 渲染器、PMREM、后处理调度
      sky-shader.js           # SALTLINE_SKY
      shadow-patch.js         # SALTLINE_SHADOW (PCSS)
      post-shader.js          # SALTLINE_POST (SSAO/VolFog/Bloom/AgX/ACES/Grain/FXAA)
    mats/
      index.js                # 程序化纹理缓存与材质工厂
      patches.js              # onBeforeCompile 湿润/锈蚀/掉漆补丁
    physics/
      index.js                # 空间哈希、碰撞体、胶囊推进与射线
    props/
      index.js                # 注册表与 PROP_SIZES
      containers.js           # 集装箱与结构件
      industrial.js           # 围栏、灯杆、油桶、机械件
      hands.js                # 第一人称手套与手臂
    level/
      index.js                # 关卡组装与动态更新
    backdrop/
      index.js                # 远景吊机、船只与剪影
    ground/
      index.js                # 湿沥青、平面水洼反射、Gerstner 海面
    fx/
      index.js                # 雨丝/雨幕、滴水、水花、曳光、火花
    audio/
      index.js                # 总线、混响、事件触发与动态音乐
      synth.js                # OfflineAudioContext PCM 合成器与声表
    input/
      index.js                # 键鼠、手柄、触屏输入
    player/
      index.js                # 移动、视角、跳跃、bob、后坐、震屏
    combat/
      index.js                # 命中箱与伤害分发
    weapon/
      index.js                # 射击、换弹、抛壳、弹簧动画
      pac9-mesh.js            # 程序化武器几何构建
    enemies/
      index.js                # AI 调度与波次生成
      rig.js                  # iu 程序化骨骼系统
      gull.js                 # 无人机模型与行为
      hound.js                # 机器狗模型与行为
    ui/
      styles.css              # 原 <style> 提取
      hud.js                  # 罗盘、目标、准星、受击弧、交互环、字幕
      menus.js                # 标题/暂停/设置/控制/死亡/结算
    game/
      index.js                # 状态机、目标交互与流程控制
  tools/
    verify-visual.mjs         # Playwright 确定性基线截图与像素对比脚本
```

### 2.3 分步拆分实施路线（五波渐进提取 + 门禁验证）

| 步骤 | 内容 | 验收方法 |
|---|---|---|
| **Step 1.0 基线采集** | 基于 `reference/saltline-fable-5.2/index.html` 编写 `tools/verify-visual.mjs`：使用固定参数 `?seed=4207&dt=0.016667&noaudio=1` 采集 **标题页 + 4 个固定机位画面（含开火帧） + 全部 9 个 `?show=` 独立展台截图**，记录 `window.__stats()` 与 `window.__errors`。 | 生成 `tools/baseline/` 黄金图像集，确保 0 报错且同一基线连续运行两次像素差异为 0。 |
| **Step 1.1 解绑 Three.js** | 初始化 Vite + `three@0.180.0`，将 `index.html` 与 `src/ui/styles.css` 剥离出来，把 `game.pretty.js` 中 `L1–23820` 的内联 Three.js 替换为 `import * as THREE from 'three'`（先通过一个兼容映射对象 `lt` 无损桥接全部标识符）。 | 运行 `verify-visual.mjs` 对比 `tools/baseline/`，确认 Three.js r180 官方包与内联版本像素一致、0 运行时错误。 |
| **Step 1.2 波次 A（底层与物理）** | 拆出 `src/core/*` 与 `src/physics/index.js`，清理跨模块隐式全局引用，改为显式 ES `import/export`。 | 跑通视觉对比门禁 + `physics` 射线/碰撞冒烟检查。 |
| **Step 1.2 波次 B（渲染与环境）** | 拆出 `src/render/*`、`src/mats/*`、`src/ground/index.js`、`src/fx/index.js`，特别保证 `SALTLINE_SKY`、`SALTLINE_SHADOW`、`SALTLINE_POST` 的 GLSL 源码与 `ShaderChunk` 注入完全原样迁移。 | `?show=render`、`?show=mats`、`?show=ground`、`?show=fx` 像素差 < 0.5%。 |
| **Step 1.2 波次 C（场景与道具）** | 拆出 `src/props/*`、`src/level/index.js`、`src/backdrop/index.js`。 | `?show=props`、`?show=level`、`?show=backdrop` 像素差 < 0.5%。 |
| **Step 1.2 波次 D（操控、武器与敌人）** | 拆出 `src/input/index.js`、`src/player/index.js`、`src/combat/index.js`、`src/weapon/*`、`src/enemies/*`。 | `?show=weapon`、`?show=enemies` 像素差 < 0.5%，开火/换弹/受击状态正常。 |
| **Step 1.2 波次 E（音频、UI 与主控）** | 拆出 `src/audio/*`、`src/ui/hud.js`、`src/ui/menus.js`、`src/game/index.js`、`src/main.js`，消除外层 IIFE 与混淆桥接变量。 | 全量 14 张截图通过对比；人工实机验证键鼠、触屏与 WebAudio 全部正常。 |
| **Step 1.3 语义去混淆与契约化** | 对拆分后各模块中的单字母/混淆变量（如 `i, e, t, n`、函数名 `Hg/Gg/C1/O1/Cf/dm/Em` 等）按职责重命名为清晰语义标识符，为 `ctx` 总线补全 JSDoc 接口定义；配置 `vite build` 生产构建与可选单文件构建。 | 代码可读可维护；生产包运行稳定，所有门禁全绿。 |

### 2.4 阶段一完成门禁（Gate M1 — 已通过）

- [x] `window.__errors.length === 0`（无控制台报错、无未捕获异常、无 GLSL 编译警告）。
- [x] 全部 9 个 `?show=<module>` 展台与 4 个固定机位截图通过 `verify-visual.mjs`（全部 **0.000% 像素差异 / rmse 0.00**）。
- [x] `window.__stats()` 中的 draw calls、triangles 与原版参考基线逐项完全一致。
- [x] `gameplay-smoke` 实机冒烟通过（点击 `DEPLOY` → 进入 `playing` → 初始化非桩 WebAudio → 射击扣弹 `30 → 29`，`err=0`）。

| 检查项 | 错误数 | 像素差异 | RMSE | Draw Calls | 三角面数 |
|---|---|---|---|---|---|
| `01-title` | 0 | 0.000% | 0.00 | 416 | 2,713,665 |
| `02-apron` | 0 | 0.000% | 0.00 | 496 | 2,902,875 |
| `03-puddle` | 0 | 0.000% | 0.00 | 484 | 2,901,831 |
| `04-weapon` | 0 | 0.000% | 0.00 | 494 | 2,902,527 |
| `show-render` | 0 | 0.000% | 0.00 | 91 | 64,382 |
| `show-mats` | 0 | 0.000% | 0.00 | 349 | 292,136 |
| `show-props` | 0 | 0.000% | 0.00 | 484 | 200,120 |
| `show-level` | 0 | 0.000% | 0.00 | 215 | 1,578,570 |
| `show-backdrop` | 0 | 0.000% | 0.00 | 80 | 185,780 |
| `show-ground` | 0 | 0.000% | 0.00 | 77 | 36,192 |
| `show-fx` | 0 | 0.000% | 0.00 | 38 | 21,365 |
| `show-weapon` | 0 | 0.000% | 0.00 | 39 | 53,222 |
| `show-enemies` | 0 | 0.000% | 0.00 | 47 | 62,088 |
| `gameplay-smoke` | 0 | — | — | — | `state=playing, ammo 30→29, audioStub=false` |

> 技术架构深度解析与模块改造指南见：[docs/architecture.md](architecture.md)。

---

## 3. 阶段二：Vein Breaker 肉鸽挖矿游戏改造计划（待重设计）

> [!IMPORTANT]
> **设计重置声明（2026-11-28）**：按用户要求，旧版 `docs/design/00-vision.md`、`01-character.md` 等设计文档不再作为阶段二蓝本；阶段一完成后将从零重新共创 Vein Breaker 的肉鸽挖矿玩法、数值与体验设计。
> **TypeScript 渐进接入**：阶段二所有新建与重写模块将使用 TypeScript（引入 `tsconfig.json`：`strict: true, allowJs: true, checkJs: false`，锁定 `@types/three@0.180.0`，并在 `src/core/types.ts` 定义 `GameContext` 与 `EventMap` 类型契约），与阶段一拆出的 `.js` 表现层模块平稳混编、逐步替换。

以下为早期设想方向草案（仅供参考，待重新设计后替换）：

### 3.1 Stage 2.1 — 视觉与氛围转向（雨夜港口 → 坍塌矿脉）

- **保留管线精华**：完整保留 HDR、SSAO、半分辨率体积雾、6 级 Karis Bloom、眼适应、AgX+ACES 混合、青影/暖高光 split-tone 与胶片颗粒。
- **光影与天空替换**：关闭港口 `SALTLINE_SKY` 与海面；改为闭合矿洞顶板 + 强对比工业钠灯工作灯柱（驱动体积雾丁达尔光束）+ 玩家头灯聚光灯（随“面罩灯”升级扩大半径）+ 深处晶簇微弱自发光。
- **表面材质复用与改调**：将“湿沥青 + 水洼平面反射”改造为“潮湿玄武岩/页岩矿道 + 地下积水坑反射”；将“集装箱波纹与锈蚀补丁”改造为“工业矿架/工字钢/锈蚀轨道与矿车”。
- **粒子系统改造**：将“雨丝/屋檐滴水”切换为“矿顶渗水滴落 + 空气悬浮矿尘（体积光内高密度闪烁）+ 矿石碎裂飞溅岩屑”。

### 3.2 Stage 2.2 — 核心采矿循环与工具替换（PAC-9 → 电磁凿岩枪）

- **新增 `src/mining/` 模块**：
  - 定义矿脉/矿砖簇数据结构：硬度分级（岩石 1 HP、铜矿 2 HP、铁矿 3 HP、晶核 5 HP）、体积占格（1–2 格）与矿石价值表。
  - 按 HP 档位共享材质变体与裂纹 Shader 扰动，HP 归零时触发碎裂粒子并更新 `physics` 空间哈希碰撞体（实现真·破壁开路）。
  - 掉落矿石实体具备物理弹跳与磁吸飞入背包轨迹（受“磁力线圈”升级影响吸附半径）。
- **替换 `src/weapon/`**：
  - 将 PAC-9 替换为程序化构建的 **电磁凿岩枪（Vein-Breaker Drill Rifle）**：保留弹簧阻尼三姿态与视图模型独立 FOV，删除弹匣换弹，改为 **连射积热 + 过热强制冷却（1.5s）+ 散热片直观发光动画**。
  - 实现“**手会脏**”机制：随采矿次数累加视图模型手套与枪身的矿尘/泥浆覆盖度（Shader uniform 驱动），回到撤离电梯时冲洗重置。
  - 落地另外两个核心动词：**脉冲扫描（Q / 扫过矿层显影矿脉轮廓与价值）**与 **定时炸药包（G / 爆破硬矿或诱发局部塌方）**。

### 3.3 Stage 2.3 — 肉鸽下潜循环（氧气、程序化房间拼装、电梯撤离与局间成长）

- **程序化房间图拼接（`src/level/generator.js`）**：按 [roadmap.md](roadmap.md) 的“手工房间模板 + 随机拓扑连接”原则，构建浅层矿井的 5–6 种房间模板（入口升降机房、富矿脉房、竖井通道、废弃机械房、补给休整室、小 Boss 巢穴），按种子生成单次下潜路线并动态生成 `physics` 碰撞与体积光区。
- **氧气与背包取舍系统**：
  - 基础 6:00 氧气，冲刺消耗 ×2.5，低氧（`<25%`）触发呼吸声变粗与暗角视野收缩（不额外扣血）。
  - 每层提供 1–2 个补氧站（仅回 40%）与 1 个撤离升降机（玩家主动交互结束本趟并带回战利品，死亡则丢失未撤离矿石）。
  - 12 格背包限制：满载时移速 `-10%`，支持快捷丢弃低价值矿石以腾格装高价值矿。
- **局间升级终端（`localStorage` 持久化）**：在升降机安全区提供 10 个可视化升级节点（火力：强化枪管/散热片/震荡弹；生存：大气瓶/呼吸阀/护板/面罩灯；收益：背包架/磁力线圈/诱饵信标）。
- **HUD 终端化重构**：保留 Saltline 的字体家族与色板 token（`#0b0d0f` / `#e8e4da` / `#ffb347` / `#ff5a40`），把顶部罗盘改为矿井深度/方向与电梯方位指示，右下弹药区改为 **枪身热量条 + 背包格数/价值**，左下为 **氧气压力表 + 护板状态**。

### 3.4 Stage 2.4 — 矿洞敌人与环境威胁（S1 垂直切片阵容）

复用 `enemies/rig.js`（`iu` 程序化骨骼）与 AI 框架，替换港口无人机/机器狗：

1. **矿蠕（Grub — 近战压迫）**：多节虫躯骨骼，沿地面/墙缘爬行逼近，逼迫玩家边打边退、消耗走位空间与氧气。
2. **晶簇炮塔（Shard Turret — 远程骚扰）**：固定于矿壁的晶体节瘤，蓄能红光 Telegraph 后射出可躲避晶刺，引导玩家利用矿柱掩体或炸药清除。
3. **飞蠹群（Mites — 群体骚扰）**：小型飞行集群（复用 Gull 空间转向逻辑），打断玩家专注挖矿的节奏，适合用震荡弹或窄口清群。
4. **环境威胁（非 AI 高记忆点）**：**瓦斯囊（Gas Bladder）**受击引爆连锁清群/伤敌；**不稳定顶板（Loose Ceiling）**可被玩家刻意打塌砸碎下方敌人或封闭通道。
5. **小 Boss — 矿母（Vein Mother）**：占据整面矿墙的巢穴实体，需打掉附着晶节并利用矿柱卡视线，击败后开启深层价值矿脉或触发紧急撤离倒计时。

### 3.5 Stage 2.5 — 矿洞音景与 Mara 无线电叙事

- **程序化矿洞音景（`src/audio/synth.js`）**：用 `OfflineAudioContext` 重新合成低频通风嗡鸣、岩壁滴水回声、凿岩枪电弧击发与过热泄气声、不同硬度矿石破碎清脆感、矿石磁吸递增音阶（`combo chime`）、低氧粗重呼吸与心跳。
- **自适应音乐层**：保留 5 层交叉淡化结构，映射至“安全探索 → 采矿节奏 → 遭遇战 → 低氧/倒计时高压撤离”。
- **Mara 无线电与环境叙事点**：保留 Saltline 的底部无线电字幕系统（`.comms`），接入浅层矿井 4–6 个环境叙事物（废弃头盔、钻机残骸、封锁涂鸦、遗留录音），每段触发 Mara 不超过 3 句的克制调度对白。

### 3.6 Stage 2.6 — 性能预算、打磨与 S1 验收（Gate M2）

- **性能目标**：中端桌面显卡 1080p 稳定 60fps；保留 Low / Medium / High / Ultra 四档质量切换与动态分辨率缩放。
- **自动化验证**：扩展 `tools/verify-visual.mjs` 为完整的 E2E 冒烟与视觉回归测试（开局下潜 → 扫矿 → 打碎矿砖 → 磁吸回收 → 遭遇敌人 → 触发撤离/结算），确保 `window.__errors === 0`。
- **分发产物**：支持浏览器直玩（纯静态构建 `dist/`）与单文件 HTML 打包导出，便于外部试玩测试（目标：8/10 试玩者能主动描述“贪 vs 撤”的决策并想继续下一趟）。

---

## 4. 版权与原创合规边界

`reference/saltline-fable-5.2` 原仓库未附带开源许可证（无 LICENSE）。因此本计划严格区分两个阶段的合规边界：

1. **阶段一（本地研究与架构拆解工作台）**：仅在本地离线拆解与验证工程可行性，不将原参考游戏内容作为公开产品发布。
2. **阶段二（Vein Breaker 正式产品开发）**：
   - **100% 替换内容层**：港口场景、集装箱、PAC-9 武器、Gull/Hound 敌人、剧情无线电、音频波形与 HUD 文案必须全部替换为 Vein Breaker 原创设计与程序化资产。
   - **渲染/物理/工具链洁净重写（Clean-Room Rewrite）**：公开发行或商业发布前，需对阶段一拆出的渲染 Shader、后处理调度、空间哈希碰撞与离线音频合成器按照技术原理进行独立重写，确保代码知识产权完全归属于 Vein Breaker。

---

## 5. 里程碑总览与下一步行动

| 里程碑 | 核心产出 | 完成标志 |
|---|---|---|
| **M0 备份与计划（已完成）** | `archive/rust-bevy` 备份、清理 Rust 残留、本计划书定稿 | `main` 目录整洁，旧版随时可回溯 |
| **M1 保真模块化拆分（已完成）** | `Vite + Three.js r180` 27 模块工程 + `verify-visual.mjs` + `docs/architecture.md` | **Gate M1 已通过**：13 路截图 `0.000%` 像素差、`0` 报错、冒烟测试通过 |
| **M2 Vein Breaker 设计与 TS 改造** | 重新设计核心肉鸽挖矿玩法 + TypeScript 渐进接入 + 垂直切片落地 | **Gate M2**：重新设计后定标 |

### 下一步

阶段一已全部完成并通过 Gate M1，可按需开展：
1. 运行 `npm run dev` 实机体验或浏览 `?show=render|mats|props|level|backdrop|ground|fx|weapon|enemies` 与 `?bench=1`；
2. 结合 [docs/architecture.md](architecture.md) 熟悉引擎各模块；
3. 开启阶段二：重新设计 Vein Breaker 肉鸽挖矿玩法，并接入 `TypeScript` + `src/core/types.ts` 契约层。
