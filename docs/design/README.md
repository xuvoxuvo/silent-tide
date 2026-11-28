# Vein Breaker 设计手册与 G0 评审清单（阶段二 · 破壁双幕）

## 设计文档目录

| 编号 | 文档 | 核心内容 |
|---|---|---|
| 00 | [00-vision.md](00-vision.md) | 方向 C 破壁双幕愿景、3 条支柱 + 3 条反支柱、5 部参考作品 |
| 01 | [01-character.md](01-character.md) | 破壁掘进员身份、5 动词、地震威胁 × 晶窟氧气双资源机制 |
| 02 | [02-world.md](02-world.md) | 暴雨露天矿台 ↔ 可破壁地下晶窟 `interiorBoxes` 切换规则、三层混合破坏 |
| 03 | [03-level-grammar.md](03-level-grammar.md) | 玩家物理度量、5 分钟节奏拍表与 S1 关卡布局地图 |
| 04 | [04-combat.md](04-combat.md) | 3 把首发武器破坏规格（凿岩/重炮/切割折射）与晶蚀混合体敌人生态 |
| 05 | [05-economy.md](05-economy.md) | 3 种矿石经济、4 套 Destruction-Proc 遗物、双曲+离散平衡策略 |
| 06 | [06-art-audio.md](06-art-audio.md) | 5 色色板、冷蓝/暖灯强对比光照与双卷积混响 3 层音频设计 |
| 日志 | [CHANGELOG.md](CHANGELOG.md) | 设计迭代决策变更记录 |

---

## G0 设计评审检查表（全部打勾后进入工程实现）

- [x] **10 分钟体验流程能讲通**：开场表层试掘 → 轰穿山壁进晶窟躲氧压抢矿 → 回表层开 3 选 1 遗物形成破坏联动 → 启动信标迎战狂潮与精英 Boss 结算。
- [x] **3 条支柱各有明确对应**：取矿即战斗（3 武器破坏 + 4 遗物 Proc）、双幕压力赌博（震动时钟 + 洞内 O2 倒计时）、湿润重工视觉（水洼反射/光柱/Bloom/倒角几何）。
- [x] **3 个最危险假设 + S1 验证方式**：
  1. *破壁进洞会不会暗到看不清？* → 洞内强制配挂暖灯 + 高亮发光青/金矿块，Playwright 截图实查亮度对比；
  2. *动态增删大量矿块碰撞盒会不会卡顿/漏穿？* → S1 控制在 80~140 个模块化矿块，按状态复用材质、`removeBox` 后同步测试穿行与折射；
  3. *三把武器手感与破坏视觉差异够不够明显？* → S1 同场同壁测试 1/2/3 切换，验证单块剥离 / 球形塌方+钟乳石坠落 / 3 向晶体折射光束。
- [x] **敌人无换皮**：`drill_hound`（地面冲撞+背晶弱点）与 `saw_gull`（空中扫射+机腹核心），第一反应与 Counter 完全不同，并为 S2 预留纯机械/虫群可扩展槽位。
- [x] **反支柱写清楚**：不堆全图体素小方块、不堆纯数值白板、不做站桩读条挖矿。

---

## 设计 → 技术需求映射表（转交给阶段二 S1 开发）

| 设计需求 | 对应技术模块 | 优先级 |
|---|---|---|
| 数字键 `1`/`2`/`3` 切枪、世界命中返回精确 `CollisionBox` | `src/engine/{input/bindings,core/types,fps/combat}.ts` | P0 |
| 模块化可破坏矿脉 + 3 态材质池 + 晶刺弹射 + 磁吸矿块池 | `src/games/vein-breaker/mining/vein-field.ts` | P0 |
| 方向 C 暴雨露天矿台 + 可破壁封门 + `interiorBoxes[0]` 地下晶窟 | `src/games/vein-breaker/level/quarry-cavern.ts` | P0 |
| 三武器 CAD 视图模型 + 震荡破拆 + 激光 3 向晶体折射渲染 | `src/games/vein-breaker/weapon/mining-arsenal.ts` | P0 |
| 晶蚀机械混合体 `drill_hound` / `saw_gull` 与精英 Boss 缩放 | `src/games/vein-breaker/enemies/crystal-machines.ts` | P0 |
| 混合压力、3 选 1 遗物升级弹窗、信标倒计时 Boss 闭环 | `src/games/vein-breaker/{game,ui}/` | P0 |
| 挖矿武器/晶碎/磁吸/混响程序化音频包 | `src/games/vein-breaker/audio/mine-audio.ts` | P1 |
