# Spec 001 — Vein Breaker 阶段二 S1 垂直切片（方向 C 破壁双幕）

## 1. 目标（玩家体验）
交付首个完整可玩的《Vein Breaker》方向 C 垂直切片：玩家降落在暴雨露天矿台，可用 `1`/`2`/`3` 实时切换三把破坏机制完全不同的武器轰穿矿壁进入暖光地下晶窟，触发氧气倒计时与破坏遗物链（弹射晶刺/连锁震爆/磁吸散热/超载），并在回表层开 3 选 1 遗物后启动钻井信标击败晶王赢得胜利。

## 2. 接口与边界
- 引擎侧仅做 3 处极小通用扩展（`bindings.ts` 加 `Digit1/2/3`、`types.ts` `ShotResult.box`、`combat.ts` 回填 `worldHit.box`），严禁引擎 `import` 游戏目录。
- 所有新玩法放于 `src/games/vein-breaker/` 并实现 `GameDefinition`；`src/main.ts` 支持默认启动 `veinBreakerGame`，并通过 `?game=saltline` 无缝回切 `saltlineGame` 保证 Saltline `npm run verify` 零退化。

## 3. 验收标准（Given / When / Then）
1. **Given** `npm run verify` 运行时带上 `?game=saltline` 参数，**When** 执行全部 13 组 Saltline 视觉基线与 E2E 冒烟，**Then** 全部 `diff < 1.0%` 且 `err=0`。
2. **Given** 启动默认 `veinBreakerGame` 进入游戏，**When** 按 `1` / `2` / `3` 切换武器并对封门矿壁与晶簇开火，**Then** 凿岩机可单块击碎剥落矿石并产出磁吸矿块；震荡重炮可炸塌大范围岩块并震落钟乳石；聚能切割钻束命中 `crystal` 时产生清晰折射分支光束且实时移除对应碰撞体（玩家可直接穿入洞内）。
3. **Given** 玩家穿越破壁缺口进入地下晶窟（`interiorBoxes[0]`），**When** 逗留数秒再退回暴雨矿台，**Then** O2 数值明显下降并在退出后恢复，室内外光影/雾效/雨滴隔离正常工作。
4. **Given** 玩家收集矿石后按 `E` 打开补给终端（或触发升级），**When** 选择一件遗物（如 `弹射晶刺`），**Then** 后续打碎矿块真实触发追踪晶刺命中附近 `drill_hound` / `saw_gull` 并造成伤害/击杀。
5. **Given** 运行 `npm run verify:vb`，**When** 执行完整构建与无头 Chrome 冒烟+4 角度渲染截图，**Then** `window.__errors.length === 0`、`audioStub === false`、`brokenBlocks > 0`、`oreCollected >= 0` 且实查截图画面通透清晰。
