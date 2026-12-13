# 设计变更日志（CHANGELOG）

- **2026-11-28（阶段二重启立项定稿）**：废弃早期纯文档旧方案，依据架构迁移后的 `src/engine/` 能力与用户拍板，重撰 `00-vision` ~ `06-art-audio` 完整设计手册：锁定方向 C（破壁双幕）、混合压力机制（表层震动时钟 + 晶窟氧气限时）、3 武器差异化破坏（脉冲凿岩机 / 液压震荡重炮 / 聚能切割钻束）与晶蚀机械混合体（多风格扩展框架）。
- **2026-12-04（《Ori × Fe》荧光折纸林视觉标杆 `LUMENWOOD · 萤林` 达标归档）**：验证写实工业场景纯代码产出难以跨越恐怖谷后，基于引擎零改动方案落地 `src/games/fe/`（12 个原创 GLSL 着色器、4-tap 实时月光软阴影、真实平面镜溪流倒影、26 类折纸生态道具、Bayer 近镜斑点半透、5 类生态粒子团、蜻蜓/灵蝶/游鱼/惊鸟 4 层活物、踩水/发光足迹/弹性拨草与混响/采样混合音频），达成 **80 分美术与交互基线**（`7da0bd2` → `84302d3` → `b579dff`）。完整经验教训与 80→95 分路线记录于 [lumenwood-retrospective.md](./lumenwood-retrospective.md)。
- **2026-12-05（《无声之潮 / The Silent Tide》正式立项、3D 低模生态调研与 GitHub Pages 文档站重制）**：
  - 锁定基于 2018 原案的 8 章完整关卡与解谜蓝图（[silent-tide-level-design.md](./silent-tide-level-design.md)）：全程第一人称沉浸（参考《艾迪芬奇的记忆》3D 空间浮空诗句）、`轻唤·唤鱼` + `沉息·听鱼` 双交互、严格按序章→第七章顺序推进，并产出第三章断桥、第四章沙海、第七章黄金钟三幅关键概念原画。
  - 完成 WebGL2 / Three.js r180 三方库与 CC0 资源深度调研报告（[3d-ecosystem-report.md](../research/3d-ecosystem-report.md)），确立“外部低模骨架（`ez-tree` / KayKit / Quaternius）+ 统一 Ori×Fe 着色器覆写 + `troika-three-text` + `simplex-noise` + `three-mesh-bvh` + `yuka` + Freesound/Kenney CC0 音频”的混合技术栈。
  - 彻底清理过时 Vein Breaker / Breakwater-09 / Saltline 拆解文档，重制零 CDN、可直接 GitHub Pages 托管的北欧靛蓝极光×黄金钟主题静态文档站（`docs/index.html` 与三份 HTML 图文专题报告）。
- **2026-12-05（《无声之潮》9 大开源生态库集成 + 序章「梦」与第一章「起点」可玩实装）**：
  - 一次性接入 9 个 Vanilla Three.js + Strict TS 高价值三方库：架构层 `miniplex`（ECS）、`xstate` v5（章节与谜题状态机）、`mitt`（事件总线）、`gsap`（演出时间轴）；3D 与叙事层 `troika-three-text`（3D SDF 文字）、`simplex-noise`（地貌噪声）、`three-mesh-bvh`（空间碰撞加速）、`@dgreenheck/ez-tree`（有机分叉树骨架 + 统一 Ori×Fe 着色器覆写）与 `yuka`（白色光鱼 Boids 集群）。
  - 落成 `src/games/silent-tide/` 可复用 8 章框架，并实装 **序章·梦**（星夜明镜湖、ez-tree 银白巨树、32 条 yuka 白光鱼灵体、3D 浮空诗句、轻唤升起 6 块沉石与白光转场）及 **第一章·起点**（晨雾鱼尾村落、6 座木屋、5 名静默低语村民、村口铁链锁闸、`沉息·听鱼` 三条银蓝隐脉与枯藤古老石拱门），通过 `npm run verify:tide` 6 机位实机 WebGL2 零报错验收。
- **2026-12-13（项目正式定名《无声之潮 / The Silent Tide》，项目代号 `silent-tide`）**：
  - 废弃草稿名《The Fish · 黄金之钟》，正式定名为 **《无声之潮》（The Silent Tide）**，工程与目录代号统一为 `silent-tide`（`src/games/silent-tide/`、`package.json`、`npm run verify:tide`），同步重构诗意开始界面与文档站命名。
