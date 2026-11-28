/**
 * Thin application entry point selecting GameDefinition (`?game=saltline` for regression baseline, default `veinBreakerGame`).
 * 薄应用入口：默认启动 Vein Breaker（传入 `?game=saltline` 可切回原版 Saltline 做回归对照）。
 */

import { runGameApp } from './engine/runtime/app.js';
import { saltlineGame } from './games/saltline/index.js';
import { veinBreakerGame } from './games/vein-breaker/index.js';

const params = new URLSearchParams(location.search);
runGameApp(params.get('game') === 'saltline' ? saltlineGame : veinBreakerGame);
