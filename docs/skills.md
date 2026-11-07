# 游戏技能库

> 版本：2026-11-08
> 目的：让"专业游戏设计"变成可加载、可复用、可审计的指令，而不是每次靠临场发挥。

## 1. 已安装

DSH 会自动扫描 `.agents/skills/<name>/SKILL.md`，安装后立即出现在会话技能目录里。

| 技能 | 覆盖 | 用在哪 | 来源 |
|---|---|---|---|
| [`fps-shooter`](../.agents/skills/fps-shooter/SKILL.md) | FPS 核心循环、hitscan/弹丸、TTK、后坐、扩散、命中反馈 | 战斗设计、武器调参 | awesome-gamedev-agent-skills |
| [`level-design`](../.agents/skills/level-design/SKILL.md) | 灰盒流程、玩家度量、节奏曲线、gating、遭遇设计 | 关卡语法、房间设计 | 同上 |
| [`game-feel`](../.agents/skills/game-feel/SKILL.md) | 震屏、顿帧、缓动、挤压拉伸、击退、反馈分层 | 打击感、拾取、死亡 | 同上 |
| [`game-ai`](../.agents/skills/game-ai/SKILL.md) | FSM、行为树、黑板、转向、A* | 敌人 AI | 同上 |
| [`game-ui-ux`](../.agents/skills/game-ui-ux/SKILL.md) | HUD、菜单、锚点布局、焦点导航、状态栈 | HUD/菜单/设置 | 同上 |
| [`audio-design`](../.agents/skills/audio-design/SKILL.md) | 总线、dB、ducking、自适应音乐、SFX 变体 | 音频方向与混音 | 同上 |
| [`performance-optimization`](../.agents/skills/performance-optimization/SKILL.md) | 帧预算、CPU/GPU 定位、批处理、对象池 | 性能与优化 | 同上 |
| [`vb-dev-loop`](../.agents/skills/vb-dev-loop/SKILL.md) | 本项目的实现循环（spec → slice → verify） | 所有代码改动 | 本项目 |

### 1.1 来源与许可

- 仓库：[gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills)
- 许可：Apache-2.0（全文见 [`third_party/awesome-gamedev-agent-skills/LICENSE`](../third_party/awesome-gamedev-agent-skills/LICENSE)）
- 版权：Copyright 2026 Abhishek Barali and contributors
- 我们**原样复制**了上述 7 个技能目录（含 `references/`），未修改内容；
  归属说明见 [`third_party/awesome-gamedev-agent-skills/NOTICE`](../third_party/awesome-gamedev-agent-skills/NOTICE)。
- 升级方式：重新拉取上游对应目录覆盖；如果本地修改，必须在文件头注明改动。

> 为什么不用 `nolantait/bevy-starter` 的技能：那套是 Bevy 0.19 的 API 参考，
> 与 0.20 有已知差异（`Message`、`CursorOptions` 等）。引擎 API 由本项目的
> [`AGENTS.md`](../AGENTS.md) 事实表维护，不重复引入过期内容。

## 2. 技能在流程中的位置

| 阶段 | 主要技能 | 产出 |
|---|---|---|
| A 设计 | `vb-design-bible`、`fps-shooter`、`level-design` | vision / character / world / level grammar / combat / economy |
| B 架构 | `vb-dev-loop`、`performance-optimization` | 数据管线、状态机、预算 |
| C 切片 | `level-design`、`game-feel`、`game-ui-ux`、`audio-design` | 20 分钟最终品质 |
| D 内容 | `game-ai`、`level-design`、`audio-design` | 房间/敌人/关卡批量生产 |
| E 打磨 | `performance-optimization`、`game-ui-ux` | 优化、设置、可访问性 |

## 3. 还缺的技能（按优先级）

| 技能 | 为什么需要 | 何时写 |
|---|---|---|
| `vb-playtest` | 试玩协议、观察表、指标口径，避免"我觉得还行" | 进入 S1 前 |
| `vb-design-bible` | 把 A0–A7 的模板与 G0 评审固化 | **本轮已建** |
| `vb-content-budget` | 房间/敌人/资产的工时估算与砍量规则 | S1 结束后 |
| `bevy-0.20-facts` | 引擎 API 事实库，防止幻觉 | 随时补 |
| `vb-level-format` | 关卡 RON schema + 校验 | B1 阶段 |

## 4. 使用规则

1. **先加载，再动手**：任务命中技能描述时，先读技能，再写代码/文档。
2. **技能是缓存，不是真相**：与实际代码冲突时，以代码与实测为准，并回写技能。
3. **不要一次装一堆**：装了就没人读。当前 8 个是上限，新增必须删旧或合并。
4. **外部技能要审计**：版本、引擎假设、许可证，三样都确认后再用。
5. **项目技能优先**：外部技能给方法，`vb-*` 给本项目的具体规则与数值。
