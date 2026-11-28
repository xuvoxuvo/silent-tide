# Vein Breaker（Saltline 拆分内核）技术架构说明

> 本文面向学习与后续阶段二改造，对照当前 `src/` 下的实际模块化代码编写。
> 核心引擎锁定 `three@0.180.0`，构建工具为 `Vite` + `TypeScript`（`strict: true, allowJs: false`，`src/` 下全部 60 个源码模块均已完成 Strict `.ts` 化，含 0 个 `.js` 遗留，并将武器/敌人/音频的通用引擎内核与 `assets/` 硬编码资产解耦）。
>
> **交互式图解与 GitHub Pages 站点（推荐）**：打开 [docs/index.html](index.html)（支持 GitHub Pages `/docs` 发布及 `file://` 离线查看），下设三篇深度报告：[01 渲染与高完成度秘诀](reports/rendering-polish.html)、[02 零外部资产模型与声音揭秘](reports/procedural-assets.html)、[03 工程与 TS 迁移决策 Q&A](reports/engineering-qa.html)。
>
> 常用工程检查：`npm run typecheck`（`tsc --noEmit` 严格类型检查）→ `npm run build` → `npm run verify`（Playwright 13 组视觉像素回归门禁）。

---

## 1. 全局架构与运行生命周期

整个工程采用 **上下文依赖注入（`ctx`） + 同步事件总线（`events`）** 模式，所有子系统相互独立、不直接修改彼此内部状态。

### 1.1 `ctx` 上下文（全局挂载为 `window.__G`）

由 [src/main.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/main.ts) 的启动函数 `boot()` 创建并逐步注入以下字段：

| 字段 | 来源模块 | 说明 |
|---|---|---|
| `THREE` | `three@0.180.0` | Three.js 命名空间引用 |
| `params` | `URLSearchParams` | 启动 URL 参数（`seed`/`dt`/`q`/`show`/`shot`/`cam`/`bench`/`noaudio`/`autostart`/`noweapon`） |
| `events` | [src/core/events.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/core/events.ts) | 同步事件总线（`on` / `off` / `emit`） |
| `rng` | [src/core/rng.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/core/rng.ts) | 确定性 Mulberry32 PRNG（默认种子 `4207`） |
| `time` | [src/main.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/main.ts) | `{ t, dt, frame, real }` |
| `quality` | [src/core/config.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/core/config.ts) | 当前画质档位对象（`test`/`low`/`medium`/`high`/`ultra`） |
| `render` / `renderer` / `scene` / `camera` / `viewCamera` | [src/render/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/render/index.ts) | HDR 渲染管线与双相机（世界 + 视图模型） |
| `mats` | [src/mats/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/mats/index.ts) | 程序化 PBR 材质库、贴花/标签与湿润 uniform |
| `physics` | [src/physics/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/physics/index.ts) | 空间哈希 AABB 碰撞、导航网格（`nav-grid.ts`）与射线检测 |
| `props` | [src/props/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/props/index.ts) | 程序化道具几何工厂（36 类工业结构/货运/机械） |
| `level` | [src/level/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/level/index.ts) | 关卡布置、室内区域 `interiorBoxes`、目标点、撤离区 |
| `backdrop` / `ground` / `fx` | `backdrop/*.ts` / `ground/*.ts` / `fx/*.ts` | 远景剪影、湿沥青/海面/水洼反射、粒子特效 |
| `audio` | [src/audio/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/audio/index.ts) | 可复用 DSP 内核（`dsp-core.ts`）+ 5 总线 WebAudio 混音与 `assets/saltline-{sfx,music}.ts` |
| `input` | [src/input/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/input/index.ts) | 键鼠（Pointer Lock）/ 手柄（`bindings.ts`）/ 触屏摇杆（`touch-overlay.ts`） |
| `player` / `combat` / `weapon` / `enemies` | `player/index.ts` / `combat/index.ts` / `weapon/*.ts` / `enemies/*.ts` | FPS 运动、射线伤害结算、CAD 武器内核+弹簧姿态（`weapon/cad-core.ts` + `assets/pac9-rifle.ts`）、骨骼/IK 内核+AI（`enemies/rig-core.ts` + `assets/saltline-units.ts`） |
| `hud` / `game` | [src/ui/hud.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/ui/hud.ts) / [src/game/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/game/index.ts) | HUD 界面控制与游戏主状态机（`mission-config.ts`） |

### 1.2 异步启动顺序与降级桩（`STUBS`）

启动过程通过 `setBootStep(msg, progress)` 驱动 `#boot` 进度条，并通过包装器 `mountModule(key, label, factory, required)` 加载每个模块：若非核心模块加载失败（或处于 `?show=` 单模块展台模式），会自动回退到 [src/core/stubs.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/core/stubs.ts) 中的 `STUBS`（`dr`），保证整个系统不崩溃。

```mermaid
flowchart LR
  Boot["QC() 初始化 ctx / rng / quality"] --> Render["render (必需)"]
  Render --> Mats["mats + physics + props + input"]
  Mats --> Branch{"?show= 展台模式?"}
  Branch -- 是 --> Show["加载 80m 测试地面 + 目标模块 showcase()"]
  Branch -- 否 --> World["level (必需) -> backdrop -> ground -> physics.build()"]
  World --> Gameplay["fx -> audio -> player -> combat -> weapon -> enemies -> hud -> game"]
  Show --> Ready["render.onLevelReady() + 启动主循环"]
  Gameplay --> Ready
```

### 1.3 主循环 `update` 顺序（每帧）

主循环在 `t.renderer.setAnimationLoop(...)` 中按严格顺序推进：
1. `input.update(dt)`：采样键鼠、手柄、触屏输入；
2. `game.update(dt)`：状态机流转（`title` / `intro` / `playing` / `paused` / `dead` / `complete`）；
3. 若处于活跃游玩状态（非 `title`/`paused`）：依次 `player.update(dt)` → `weapon.update(dt)` → `enemies.update(dt)`；
4. 枪械室内外湿润平滑过渡：`weapon.setWetness(c)` 根据相机是否处于 `level.interiorBoxes[0]` 内平滑插值 `0.3 ↔ 1.0`；
5. 环境与表现更新（非 `paused`）：`fx` → `ground` → `level` → `backdrop` → `mats`；
6. 音画同步：`audio.update(dt)` → `hud.update(dt)`；
7. `render.frame(dt)` 执行 HDR 与后处理渲染；
8. `input.endFrame()` 清理单帧按键脉冲，递增 `window.__frames`（第 2 帧置 `window.__ready = true`）。

### 1.4 内建调试与 QA 参数速查

| URL 参数 | 作用 |
|---|---|
| `?show=<mod>` | 单模块独立展台（支持 `render`/`mats`/`props`/`level`/`backdrop`/`ground`/`fx`/`weapon`/`enemies`） |
| `?seed=4207` | 固定伪随机种子 |
| `?dt=0.016667` | 锁定每帧时间步长（用于确定性截图对比） |
| `?q=test\|low\|medium\|high\|ultra` | 强制指定画质档位 |
| `?shot=1` | 跳过标题卡与开场动画，直接进入首帧画面 |
| `?cam=x,y,z,lx,ly,lz` | 覆盖主相机位置与朝向 |
| `?noaudio=1` | 使用静音桩替代 WebAudio |
| `?bench=1` | 开启左上角自动巡游性能统计面板（avg / median / p99 ms & FPS） |

---

## 2. 渲染管线详解（`src/render/`）

渲染系统由五个 TypeScript 模块协同完成：
- [src/render/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/render/index.ts)：WebGL2 上下文、双相机（世界相机 `LAYER_WORLD = 0` FOV `74°`，视图模型相机 `LAYER_VIEW = 1` FOV `54°`）、点光源池 `lightPool`（6 个复用点光源处理枪口火光与无人机探照灯）及室内外 PMREM 探针；
- [src/render/sky-shader.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/render/sky-shader.ts)：`SALTLINE_SKY` 全程序化云层、低角度暖阳 Mie 光晕、云隙闪电与 `buildSkyPmrem` 环境反射生成；
- [src/render/shadow-patch.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/render/shadow-patch.ts)：`patchPCSS` 在运行时替换 `THREE.ShaderChunk.shadowmap_pars_fragment` 中的 `getShadow()`，实现 8 次 blocker search + 16 次 Vogel 盘采样 + 接收面斜率偏移的 PCSS 软阴影（驱动拒绝时可由 `restoreShadowChunk` 回退到原生 PCF）；
- [src/render/post-glsl.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/render/post-glsl.ts) & [src/render/post-pipeline.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/render/post-pipeline.ts)：拆分 GLSL 着色器源码与多通道 HDR 后处理调度器。

```mermaid
flowchart TB
  Shadow["1. Sun Shadow Map (PCSS 1024~4096)"] --> HDR["2. HDR Scene Pass (MSAA 0~4x)"]
  HDR --> DepthHalf["3. Depth Copy -> Half-Res Linear Depth"]
  DepthHalf --> SSAO["4. Half-Res SSAO + 双边滤波"]
  DepthHalf --> VolFog["5. Half-Res Volumetric Fog (体积雾 + 棚屋尘埃增强)"]
  HDR --> Comp["6. Composite (HDR + AO + Fog)"]
  SSAO --> Comp
  VolFog --> Comp
  Comp --> MB["7. Motion Blur (high/ultra)"]
  MB --> Bloom["8. 6 级 Karis Bloom + 水平拉丝 Streak"]
  MB --> Adapt["9. 1x1 眼适应亮度历史帧"]
  Bloom --> Tone["10. 曝光 + AgX/ACES 混合 + Split-Tone + 暗角/色差/耀斑"]
  Adapt --> Tone
  Tone --> Final["11. Unsharp 锐化 + 胶片颗粒 + FXAA -> 屏幕"]
```

**为什么必须锁定 `three@0.180.0`？**  
`shadow-patch.js` 通过字符串定位 `THREE.ShaderChunk.shadowmap_pars_fragment` 里的 `"float getShadow("` 与 `"vec2 cubeToUV"` 注入自定义 GLSL；`mats/index.js` 也依赖 r180 的 `MeshStandardMaterial` shader chunk 锚点。升级 Three.js 大版本会破坏这些注入点。

---

## 3. 程序化材质、地面与特效

- **程序化 PBR 与着色器补丁（[src/mats/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/mats/index.ts)、`baker-glsl.ts`、`decals.ts`、`surface-patch.ts`）**：
  - 使用 GPU 离屏多渲染目标（MRT：`o0` 反照率+透明度、`o1` AO+粗糙度+金属度、`o2` 高度）在启动时实时烘焙各类材料贴图（混凝土、钢材、油漆、木托盘、聚合物、枪身金属等），并动态绘制工业贴花与编号牌。
  - 通过 `applyPatch` (`onBeforeCompile`) 为材质注入世界空间湿润度（`uSlWet`）、三平面映射（`SL_TRIPLANAR`）、掉漆锈蚀流痕与铁丝网距离抗锯齿裁剪。
- **地面与水洼反射（[src/ground/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/ground/index.ts)、`heightfield.ts`、`asphalt.ts`、`ocean.ts`、`rain.ts`）**：
  - 定义码头区椭圆形水洼分布，结合分形噪声生成湿沥青高度场与粗糙度变化；
  - 实时渲染低分辨率平面反射纹理并按表面粗糙度做 mip 模糊，海面则采用多波形叠加 shader。
- **实例化粒子（[src/fx/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/fx/index.ts)、`particles.ts`、`textures.ts`）**：
  - 雨丝（拉伸四边形）、平面雨幕、屋檐自由落体滴水、落地水花、枪口弹道曳光、跳弹火花、弹壳抛射物理弹跳（发射 `shell:bounce`）与烟尘全部使用 `InstancedBufferGeometry` / `InstancedMesh` 批处理。

---

## 4. 程序化 3D 建模与骨骼动画

- **几何批处理（[src/core/geometry.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/core/geometry.ts)）**：提供倒角盒（`bevelBox`）、车削柱体（`latheCyl`）、路径管道（`tubePath`）以及核心合并器 `mergeGeometries`（自动补全法线/UV、支持多材质分组与顶点色），将大量细碎零件合并为极少 draw call。
- **武器与第一人称手臂（[src/weapon/cad-core.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/weapon/cad-core.ts)、[src/weapon/assets/pac9-rifle.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/weapon/assets/pac9-rifle.ts)、[src/weapon/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/weapon/index.ts)）**：
  - `cad-core.ts` 封装通用 2D Shape 挖孔拉伸/车削 CAD 算子、多环手臂手套放样（`LoftBuilder`/`yl`）、武器雨滴补丁（`Bf`）与二阶阻尼弹簧；`assets/pac9-rifle.ts` 独立存放 PAC-9 步枪硬编码几何与铭文（约 53,222 三角面），阶段二可直接替换为电磁凿岩枪资产。
- **程序化骨骼与敌人（[src/enemies/rig-core.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/enemies/rig-core.ts)、[src/enemies/assets/saltline-units.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/enemies/assets/saltline-units.ts)、[src/enemies/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/enemies/index.ts)）**：
  - `rig-core.ts` 提供轻量骨骼构建器 `iu`（`RigBuilder`）、`pm`（`bindRig`）绑定为 `THREE.SkinnedMesh`、3-DOF 解析腿部逆向运动学 `q_` 与解析碰撞射线 `sM/nM`；`assets/saltline-units.ts` 独立存放 Gull/Hound 硬编码骨架、步态动画与 AI 状态。

---

## 5. 物理、输入与 FPS 手感

- **空间哈希碰撞（[src/physics/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/physics/index.ts)、[src/physics/nav-grid.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/physics/nav-grid.ts)）**：在世界范围（`x∈[-40,31], z∈[-32,30]`）以 `0.5m` 栅格构建空间哈希与 A* 导航网格，支持动态增删碰撞盒（`addBox` / `removeBox` / `build`），提供玩家胶囊体推离、地面台阶检测与射线检测 `raycast`。
- **第一人称控制（[src/player/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/player/index.ts)）**：
  - `PLAYER_TUNE`（`Mt`）集中定义全部手感数值：走/跑/蹲/ADS 速度 `3.8 / 6.4 / 1.9 / 2.4 m/s`，重力 `21 m/s²`，跳跃顶点 `1m`，土狼时间 `0.12s`，跳跃缓冲 `0.13s`。
  - **分离式后坐力**：35%（`recoilKeep`）永久保留在玩家视角上，65% 进入可恢复偏移弹簧；震屏采用三频正弦叠加。
- **输入与战斗结算（[src/input/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/input/index.ts)、[src/combat/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/combat/index.ts)）**：
  - 输入层（含 `bindings.ts` 与 `touch-overlay.ts`）屏蔽了 Pointer Lock 鼠标、自由拖拽降级、Gamepad 与触屏虚拟摇杆差异；
  - `combat.playerShot` 先测场景几何射线再测敌人受击箱，区分弱点倍率（`2.2x`）并触发 `impact` 与 `player:hitEnemy` 事件。

---

## 6. 离线程序化音频引擎（[src/audio/dsp-core.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/audio/dsp-core.ts) + [src/audio/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/audio/index.ts)）

1. **离线分片合成**：`dsp-core.ts` 提供可复用的二阶 IIR/时变滤波、模态共振器与噪声颗粒生成器；`assets/saltline-sfx.ts` 与 `assets/saltline-music.ts` 存放 Saltline 音效与 5 轨动态配乐配方，利用启动空闲帧（每帧最多 6ms）后台合成 44.1 kHz PCM `AudioBuffer`。
2. **5 总线混音图**：
   - `world` / `near` / `amb` → 20kHz 低通 → 主总线
   - `dry` / `music` → 主总线
   - 主总线 → `-10 dB` 动态压缩器 → `0.45` 增益 → `tanh` 软削波（`WaveShaperNode`）→ `0.9` 主输出
   - 空间声部支持 `inverse` 距离衰减与室外 / 室内棚屋两条卷积混响（IR）动态混合。
3. **事件驱动**：通过 `events.on` 订阅 `weapon:fire`、`impact`、`player:step`、`enemy:*`、`explosion` 等 20 余个事件，与游戏逻辑完全解耦。

---

## 7. HUD、菜单与状态机

- **CSS Token（[src/ui/styles.css](file:///c:/Users/jskyzero/workspace/vein-breaker/src/ui/styles.css)）**：通过 `--ink` (`#0b0d0f`)、`--bone` (`#e8e4da`)、`--signal` (`#ffb347`)、`--alarm` (`#ff5a40`) 与 `Big Shoulders Display` / `Barlow Condensed` / `IBM Plex Mono` 构建工业终端风格。
- **HUD（[src/ui/hud.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/ui/hud.ts)）**：2168px 顶部滚动罗盘带、世界坐标投影菱形标记、动态准星扩散、4 方向受击弧、SVG 交互进度环、底部无线电字幕（`.comms`）。
- **状态机与菜单（[src/game/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/game/index.ts)、[src/game/mission-config.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/game/mission-config.ts)、[src/ui/menus.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/ui/menus.ts)）**：管理 `title → intro → playing → paused / dead / complete` 转换，设置持久化在 `localStorage`（`saltline.settings.v1`）。

---

## 8. 改造速查地图（How to Modify）

| 我想改造什么 | 优先查看的文件 | 关键切入点 |
|---|---|---|
| 替换太阳/雾气/色调/后处理参数 | [src/core/config.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/core/config.ts), [src/render/post-pipeline.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/render/post-pipeline.ts), [src/render/sky-shader.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/render/sky-shader.ts) | `SUN`/`SKY`、`TUNE` 对象、关闭或替换天空球 |
| 修改地面湿滑/水洼/改为矿道地面 | [src/ground/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/ground/index.ts), [src/mats/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/mats/index.ts) | `heightfield.ts` 水洼表、`applyPatch` 表面湿润补丁 |
| 调整移动速度、跳跃、后坐与震屏 | [src/player/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/player/index.ts) | `PLAYER_TUNE` (`Mt`) 常量表 |
| 更换武器模型、改成凿岩枪/过热机制 | [src/weapon/cad-core.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/weapon/cad-core.ts), [src/weapon/assets/pac9-rifle.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/weapon/assets/pac9-rifle.ts), [src/weapon/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/weapon/index.ts), [src/combat/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/combat/index.ts) | `assets/pac9-rifle.ts` 武器资产、`fireRound` 与 `playerShot` |
| 增删可破坏矿砖与动态碰撞体 | [src/physics/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/physics/index.ts), [src/level/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/level/index.ts) | `physics.addBox` / `removeBox` / `build()` |
| 替换雨滴为渗水/矿尘/矿石碎屑 | [src/fx/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/fx/index.ts) | 雨粒子生成与 `impact`/`debris` 方法 |
| 新增矿洞敌人或修改 AI | [src/enemies/rig-core.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/enemies/rig-core.ts), [src/enemies/assets/saltline-units.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/enemies/assets/saltline-units.ts), [src/enemies/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/enemies/index.ts) | `RigBuilder` (`iu`) 骨骼构建、`ENEMY_TUNE` (`Ui`)、感知 `think()` |
| 改造 HUD（氧气表/背包/深度计） | [src/ui/hud.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/ui/hud.ts), [src/ui/styles.css](file:///c:/Users/jskyzero/workspace/vein-breaker/src/ui/styles.css) | DOM 节点绑定与 CSS `:root` Token |
| 更换音频与背景音乐 | [src/audio/dsp-core.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/audio/dsp-core.ts), [src/audio/assets/saltline-sfx.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/audio/assets/saltline-sfx.ts), [src/audio/assets/saltline-music.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/audio/assets/saltline-music.ts), [src/audio/index.ts](file:///c:/Users/jskyzero/workspace/vein-breaker/src/audio/index.ts) | `Go` 合成表、`onEvent` 事件监听与 5 层音乐调度 |
