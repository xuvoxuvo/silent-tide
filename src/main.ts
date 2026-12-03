/**
 * Thin application entry point selecting GameDefinition (`?game=saltline` for regression baseline, default `breakwaterGame`).
 * 薄应用入口：默认启动 Breakwater-09 断潮 09（传入 `?game=saltline` 可切回原版 Saltline 做回归对照）。
 */

import { runGameApp } from './engine/runtime/app.js';
import { breakwaterGame } from './games/breakwater/index.js';
import { saltlineGame } from './games/saltline/index.js';

const params = new URLSearchParams(location.search);
runGameApp(params.get('game') === 'saltline' ? saltlineGame : breakwaterGame);
