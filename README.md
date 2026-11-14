# Vein Breaker

第一人称射击采矿：在坍塌的矿脉里打碎矿层、回收矿石，并在氧气耗尽前决定"再挖一块还是撤离"。

- 技术栈：Rust + [Bevy 0.20](https://bevy.org/news/bevy-0-20/) + [Avian 0.8](https://joonaa.dev/blog/14/avian-0-8)
- 目标：有体量、高完成度的独立游戏（3–5 小时主线，分阶段达成）
- **当前状态：设计阶段（G0 之前）**

## 先看这里

| 文件 | 为什么重要 |
|---|---|
| [docs/roadmap.md](docs/roadmap.md) | 阶段计划、范围阶梯、Gate、内容预算 |
| [docs/skills.md](docs/skills.md) | 专业游戏技能库（设计/关卡/手感/AI/UI/音频/性能） |
| [AGENTS.md](AGENTS.md) | 给 AI 的一页契约（含"内容先行"硬规则） |
| [docs/design/](docs/design/) | 设计文档（愿景 → 角色 → 世界 → 关卡 → 战斗 → 经济） |
| [docs/research/saltline-teardown.md](docs/research/saltline-teardown.md) | 参考作品 Saltline 的渲染/手感/音频拆解 |
| [docs/research/saltline-port-plan.md](docs/research/saltline-port-plan.md) | 向本项目移植的分阶段计划 |

## 计划一句话

先花 2 周把**角色、世界、关卡、战斗、经济**在纸上定清楚（G0），
再花 2 周做只服务这些内容的技术架构，然后用 6–10 周做一个 20 分钟的**垂直切片**（S1）。
切片不达标就改或停，不硬推。

## S0 技术验证（已冻结）

`crates/` 下的射击原型是 S0 产物，用来验证移动/射击/破碎/回收的手感，**不是正式代码**：

```powershell
cargo run --offline
```

## Saltline 移植版（进行中）

按参考作品 [Saltline](https://github.com/action-game-design/saltline-fable-5.2) 逐项移植的
平行工程，独立的模块与文档：

```powershell
cargo run -p saltline_port --offline
```

场景、雨、第一人称操控、武器数值、敌人、继电器目标、HUD 与基础音频已可玩；
模块说明与保真度矩阵见 [docs/research/saltline-port-modules.md](docs/research/saltline-port-modules.md)。
与参考的画面差距、原因与补全计划见 [docs/research/visual-gap.md](docs/research/visual-gap.md)。

![S0 prototype](docs/images/prototype.png)

它能跑：第一人称移动、hitscan 射击、三种矿砖、矿石磁吸、HUD、`R` 重建。
它没有：失败条件、敌人、音频、数据驱动关卡——这些属于 S1 之后。

## 仓库结构

```
crates/vb_core   S0 纯规则（矿种、HP、伤害）+ 单测
crates/vb_game   S0 Bevy 原型（关卡/玩家/射击/采矿/HUD）
docs/roadmap.md  当前制作计划
docs/design/     设计文档（待写）
.agents/skills/  专业游戏技能 + 项目技能
third_party/     第三方技能许可与归属
```

## 已验证的版本组合

`bevy 0.20.0` + `avian3d 0.8.0` 依赖解析与编译通过；`bevy_hanabi` 与
`bevy_fps_controller` 当前仍锁 Bevy 0.19，暂不引入。
