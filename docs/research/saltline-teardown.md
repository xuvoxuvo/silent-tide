# Saltline Fable 5.2 — 技术拆解

> 参考对象：<https://github.com/action-game-design/saltline-fable-5.2>
> 本地副本：`reference/saltline-fable-5.2/`（仅作研究，不进入构建、不提交）
> 拆解日期：2026-11-15
> 说明：这是**学习笔记**，不是可复制代码。参考仓库无 LICENSE，因此所有实现必须重写，
> 不能拷贝其代码、几何或音频数据。

---

## 0. 它是什么

一个单文件网页 FPS：雨夜集装箱港口，玩家要切断 3 个 uplink（继电器），
躲避无人机 "Gull" 与机器狗 "Hound"。所有模型、贴图、声音都在运行时由代码生成，
没有外部资源（除 Google Fonts）。

- 规模：`index.html` 1.4 MB；内联 three.js + 约 26k 行（美化后）游戏代码。
- 渲染：three.js WebGL2，HDR 管线 + 自定义后处理 + 自定义材质补丁。
- 音频：WebAudio 程序化合成，启动时离线渲染成 AudioBuffer。
- 运行：`python -m http.server` 后打开，点击 DEPLOY，再点画面锁定鼠标。

本地截图（研究用，未提交）：

- `reference/tools/shots/01-title.png`
- `reference/tools/shots/04-look.png`

---

## 1. 代码结构

| 部分 | 说明 |
|---|---|
| CSS（行 7–347） | HUD、菜单、触屏控件、设置面板；设计 token 集中在 `:root` |
| three.js bundle（行 349–4195） | 压缩后的 three.js（r 版本未标注） |
| 游戏 JS（行 4196–6192） | 场景、渲染管线、雨、材质、控制、武器、音频、HUD、敌人、关卡 |
| DOM 模板（行 6080+） | 菜单/设置/控制/死亡界面，`data-f` 字段绑定 |

美化后的可读版本在 `reference/work/game.pretty.js`（50,883 行）。
下文行号均指这个文件。

---

## 2. 渲染管线

### 2.1 顺序

```
shadow map（PCSS，自定义 chunk）
  └─ HDR scene（MSAA 4x high；layer 0 世界，layer 1 视图模型）
       ├─ depth copy → half-res depth
       ├─ SSAO（half-res，12 taps，双边联合上采样）
       ├─ volumetric fog（half-res，24 steps high，双边上采样 + 远场解析雾）
       ├─ composite AO + fog 回 HDR
       ├─ motion blur（high/ultra）
       ├─ bloom（6 级 mip，Karis 平均，能量守恒混合）+ 变形宽银幕拉丝
       └─ final pass
            exposure（手动 × 眼适应）
            AgX（与 ACES 混合，agxMix 0.25）
            分级：split-tone（青影/暖高光）、S 曲线、抬黑、饱和度
            vignette + 受伤红边 + ADS 收窄
            chromatic aberration
            lens dirt / sun flare / ghosts
            unsharp mask
            film grain + dither
            FXAA
```

### 2.2 关键参数（`TUNE` 对象，行 25134）

| 参数 | 值 | 作用 |
|---|---|---|
| `volSigma` | 0.0034 | 体积雾消光 |
| `volMaxDist` | 170 m | 体积雾最远距离 |
| `volFarHaze` | 0.42 | 远场解析雾强度 |
| `volInteriorDust` | 6.0 | 室内（棚屋）尘埃增强 |
| `aoRadius` | 0.9 m | SSAO 半径 |
| `aoIntensity` | 1.6 | SSAO 强度 |
| `bloom` | 0.065 | 泛光强度 |
| `bloomMix` | 0.62 | 能量守恒混合 |
| `key` | 0.12 | 眼适应目标键值 |
| `min/maxExposure` | 0.6 / 2.0 | 曝光范围 |
| `adaptTau` | 1.5 s | 适应速度 |
| `agxMix` | 0.25 | AgX 占比（其余 ACES） |
| `ca` | 0.0013 | 色差 |
| `vignette` | 0.30 | 暗角 |
| `grain` | 0.02 | 颗粒 |
| `sharpen` | 0.30 | 锐化 |
| `lookPower` | 1.18 | 对比 S 曲线 |
| `lookSat` | 1.22 | 饱和度 |

### 2.3 阴影

- 自定义 PCSS（Percentage-Closer Soft Shadows）：16 taps，blocker search 8 taps，m 单位换算；
- 4096 阴影贴图（high），bias -0.00012，normalBias 0.02；
- 阴影贴图不自动更新（`autoUpdate=false`），由场景标记按需刷新。

### 2.4 环境光

- 从天空 shader 生成 PMREM 环境贴图，`environmentIntensity = 2`；
- 进入棚屋后切换到 `interiorEnv`，强度乘 0.5 × 1.35（`viewFill`）。

---

## 3. 光照与色彩

| 项 | 值 |
|---|---|
| 太阳方向 | `(0.916, 0.225, 0.331)` 归一化（低角度逆光） |
| 太阳颜色 | `(1.0, 0.72, 0.42)`，强度 9 |
| 天顶 | `(0.055, 0.085, 0.13)` |
| 地平线（朝太阳） | `(0.95, 0.55, 0.28)` |
| 地平线（背太阳） | `(0.16, 0.22, 0.30)` |
| 雾色 | `(0.42, 0.47, 0.52)` |
| 世界范围 | x[-40,40] y[0,30] z[-30,30]，海面 y=-1.6，码头 x=30 |

天空 shader（`// SALTLINE_SKY`，行 24393）包含：云层高度场、太阳光晕（Mie）、
云底自阴影、云隙闪电、太阳盘、远场空气透视。它不是贴图，全部程序化。

---

## 4. 材质与表面

| 系统 | 做法 | 行号 |
|---|---|---|
| 湿沥青/码头 | 世界空间噪声生成水洼高度、湿度、油污、裂缝、标线；粗糙度从 0.72（干）到 0.055（水）；水洼用平面反射 + 模糊 | 5480–5640 |
| 集装箱 | 程序化波纹、锈蚀、掉漆；共享 paint damage 模型（chip/stain/run） | 4790–5000 |
| 铁丝网 | alpha-tested 程序化菱形网格，远处退化为 1/3 覆盖抖动，避免摩尔纹 | 5390–5410 |
| 水洼反射 | 平面反射 + 粗糙度驱动的 mip 模糊；掠射角更锐 | 5620–5640 |
| 雨的湿润 | 朝上表面最强，垂直面有流痕，底面不湿；水滴法线扰动 | 5350–5360, 46920 |
| 视图模型湿润 | 枪身随雨量增加粗糙度变化 | 46924 |

---

## 5. 雨

- 实例化四边形（`InstancedBufferGeometry`），属性：位置+尺寸、轴向+长度、颜色、杂项；
- 两种模式：拉伸雨丝（streak）与平面雨幕（plane）；
- 雨滴密度在玩家附近更高（`rr *= 0.35 + 1.3*abs(rr)`）；
- 屋檐滴水线：从 7 m 自由落体，带独立生命周期；
- 落地水花：小皇冠弧 + 少量溅射液滴；
- 雨声与视觉雨量分离控制（`rain` 质量档 0–1，音频另有强度）。

---

## 6. 相机与移动（可直接移植）

### 6.1 常量（`Mt`，行 44914；`Pi`，行 23839）

| 项 | 值 |
|---|---|
| 行走 / 冲刺 / 蹲行 / ADS | 3.8 / 6.4 / 1.9 / 2.4 m/s |
| 地面加速 / 减速 | 34 / 26 m/s² |
| 空中加速 | 9 m/s² |
| 重力 | 21 m/s² |
| 跳跃顶点高度 | 1.0 m（起跳速度 `sqrt(2gh)` ≈ 6.48 m/s） |
| 土狼时间 / 跳跃缓冲 | 0.12 / 0.13 s |
| 站立 / 蹲下高度 | 1.8 / 1.15 m |
| 眼高 / 蹲眼高 | 1.68 / 1.05 m |
| FOV / ADS FOV | 74° / 52° |
| 冲刺 FOV 增量 | +6° |
| ADS 鼠标灵敏度 | ×0.6 |
| 俯仰限制 | ±1.5 rad（≈86°） |
| 头部 bob Y/X | 0.024 / 0.013 m |
| 冲刺 bob 倍率 / ADS bob 倍率 | 1.9 / 0.22 |
| 步幅（走/跑/蹲） | 1.55 / 2.1 / 1.05 m |
| 横移侧倾 | 0.02 rad |
| 落地下沉 | 0.36（最大 0.2 m） |
| 后坐保留 / 应用 / 恢复 / 保持 | 0.35 / 34 / 6.5 / 0.09 s |
| 震屏衰减 | 1.7 |
| 震屏 pitch/yaw/roll | 0.03 / 0.03 / 0.045 |

### 6.2 运动模型

- 加速度朝目标速度线性逼近：`vel += clamp(target-vel, accel*dt)`；
- 空中控制较弱；松开方向键时按减速速率停下；
- 跳跃：起跳速度由"顶点高度"反推，重力在移动前后各加一半（经典手感技巧）；
- 冲刺条件：前进输入 > 0.55、横移 < 0.6、非蹲、非 ADS、非开火；
- 落地：按落地速度产生镜头下沉弹簧 + 震屏，> 7.5 m/s 震屏，> 13 m/s 掉血；
- 掉落海面：传送回最后安全点并扣 12 血。

### 6.3 相机

- 眼位 = 身体位置 + 眼高 + bob + 落地下沉 + 后坐偏移；
- 后坐分两部分：35% 直接进入视角（`recoilKeep`），65% 进入一个会回弹的相机偏移；
- FOV 在 ADS 过渡时用更快插值（30 vs 7）；
- 横移产生轻微 roll；震屏用三条不同频率的正弦叠加，避免机械抖动。

---

## 7. 武器手感（PAC-9 Longshore）

| 项 | 值 |
|---|---|
| 弹匣 / 备弹 | 30 / 150 |
| 射速 | 720 RPM（0.0833 s/发） |
| 伤害 | 26 |
| 射程 | 300 m |
| 基础扩散 | 0.0125 rad（≈0.72°） |
| 每发 bloom | +0.17（上限 1） |
| 后坐（pitch） | 0.0068 rad × 连发系数 × ADS 0.55 |
| 连发系数 | ≤9 发 1.0，之后 0.38 |
| 战术换弹 / 空仓换弹 | 2.10 / 2.72 s |
| 瞄准 FOV | 52° |

- 射击从相机中心发射射线，曳光从枪口到命中点；
- 抛壳：位置 `[0.023,0.004,-0.028]`，速度含玩家速度；
- 枪口闪光同时触发一个短时点光源（HDR 颜色 0xFFB347 附近）；
- 视图模型两套相机：世界 FOV 74，视图模型 FOV 54（避免枪变形）；
- 视图模型姿态：腰射 `p[0.118,-0.122,-0.275] r[0.034,0.085,-0.03]`，
  ADS `p[0,-0.069,-0.135]`，冲刺 `p[-0.035,0.004,0.03] r[-0.04,0.62,0.26]`；
- 所有姿态用弹簧（stiffness/damping）过渡，而不是线性插值。

---

## 8. 音频

### 8.1 总线

```
world (22 个空间声部) ─┐
near  (12)             ├─→ lowpass 20k → master gain 1 → compressor
amb   (0.55)           │      (-10 dB, knee 6, ratio 6, attack 2ms, release 140ms)
dry   (8)              │            → 0.45 → soft clip（tanh 拐点）→ 0.9 → 输出
music (3, 0.62) ───────┘
```

- 混响：两条卷积 IR（室外 / 棚屋），湿声 0.75 / 0.95；
- 距离模型：inverse，refDistance 3，rolloff 0.6，maxDistance 400，HRTF（可选）；
- 空间声部按优先级抢占，限制同时发声数。

### 8.2 声音生成

- 启动时用 `OfflineAudioContext` 逐帧合成 PCM，再放进 AudioBuffer；
- 声音表 `Go`，事件名到合成参数；
- 环境层：`rain`、`rain_interior`、`wind`、`sea`，各自 2 s 淡入淡出；
- 随机氛围：雾笛（foghorn）、海鸥、雷声、远处金属碰撞；
- 武器：枪声（瞬态+身体+尾音）、三阶段换弹（magout/magin/bolt）、抛壳落地；
- 交互音：脚步按表面、命中按材质、受伤、UI click/hover；
- 音乐：5 层（drone/ost/perc/brass/motif）按状态交叉淡化。

---

## 9. HUD / UX

设计 token（CSS `:root`）：

| 名称 | 值 |
|---|---|
| ink | `#0b0d0f` |
| bone | `#e8e4da` |
| signal（琥珀） | `#ffb347` |
| rust | `#d2622a` |
| steel | `#8d9aa3` |
| alarm | `#ff5a40` |

字体：Big Shoulders Display（标题）、Barlow Condensed（标签）、IBM Plex Mono（数据）。
三者均为 Google Fonts / OFL，可商用。

组件：顶部罗盘带（2168 px 滚动刻度 + 方位标记）、目标追踪（继电器 3 格）、
波次警告、十字准星 + 命中标记（弱/击杀变色）、受击方向弧、交互圆环 + 按键、
击杀信息、无线电字幕、地点卡（SALTLINE TERMINAL · BERTH 4 · 05:42）。

菜单：标题卡（大字号 + 琥珀色 DEPLOY 按钮 + 右下操作表）、设置（滑杆）、
控制（键鼠/手柄/触屏三栏）、死亡结算。

---

## 10. 性能档位（`Pr`，行 23849）

| 档 | scale | MSAA | shadow | tex | volSteps | AO | planar | bloom | motionBlur | rain |
|---|---|---|---|---|---|---|---|---|---|---|
| low | 0.70 | 0 | 2048 | 512 | 12 | 否 | 0 | 是 | 否 | 0.5 |
| medium | 0.85 | 2 | 2048 | 1024 | 16 | 是 | 0.5 | 是 | 否 | 0.8 |
| high | 1.0 | 4 | 4096 | 1024 | 24 | 是 | 0.5 | 是 | 是 | 1.0 |
| ultra | 1.0 | 4 | 4096 | 2048 | 40 | 是 | 1.0 | 是 | 是 | 1.0 |

---

## 11. 移植判定

| 内容 | 判定 | 说明 |
|---|---|---|
| 后处理栈 | **可直接映射** | Bevy 0.20 自带 AgX、Bloom、AutoExposure、Vignette、CA、MotionBlur、SSAO、SSR、VolumetricFog |
| 移动/相机手感 | **直接移植数值** | 本文 §6 的常量与公式可 1:1 重写 |
| 武器手感 | **直接移植数值** | 射速/扩散/后坐/换弹/姿态弹簧 |
| HUD 语言 | **借鉴布局与 token** | 字体 OFL 可用；具体文案重写 |
| 音频架构 | **借鉴总线与事件** | 5 总线 + 卷积 + 程序化环境；声音需自己合成 |
| 雨/湿地面 | **重写** | Bevy 无现成等价物；用自定义 WGSL + SSR |
| 天空/云/闪电 | **重写或跳过** | 矿洞内不需要；若做地表段落再实现 |
| PCSS 阴影 | **先跳过** | Bevy 内置阴影 + 高质量设置够用 |
| 平面反射 | **先跳过** | 用 SSR + 环境贴图近似水洼 |
| 武器模型/关卡/剧情 | **不移植** | 与 Vein Breaker 无关 |

---

## 12. 对 Vein Breaker 的适配

Saltline 是"雨夜港口"，Vein Breaker 是"地下矿脉"。可迁移的是**技法**，不是题材：

| Saltline | Vein Breaker 对应 |
|---|---|
| 雨丝 / 屋檐滴水 | 矿顶渗水、滴水、积水洼 |
| 湿沥青反射 | 湿岩石、积水、金属轨道 |
| 低角度暖阳 | 矿灯、头灯、远处钠灯 |
| 海雾 / 体积光 | 粉尘、雾气、灯柱体积光 |
| 冷青阴影 + 暖高光 | 同一套 split-tone，但暖色更局部 |
| 港口机械剪影 | 矿架、输送带、支撑柱剪影 |

**结论**：保留 Saltline 的"低照度 + 强对比 + 湿表面 + 颗粒"视觉语言，
把雨换成渗水/粉尘，把天空换成矿洞顶板与灯。

---

## 13. 待验证

- Bevy 0.20 的 `Vignette` / `ChromaticAberration` 是否需要显式 `EffectStack`；
- `AutoExposure` 的适配速度与关键值能否接近 Saltline；
- SSAO + SSR + VolumetricFog 同时开启的性能代价（目标 1080p 60fps）；
- Bevy `Atmosphere` 是否适合做矿洞外的天光，或直接不用；
- 自定义雨粒子在 Bevy 中的实现路径（实例化 mesh vs compute shader）。
