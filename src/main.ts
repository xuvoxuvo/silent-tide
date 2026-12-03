/**
 * Thin application entry point selecting GameDefinition (`?game=saltline` for regression baseline, `?game=breakwater`, default `feForestGame`).
 * 薄应用入口：默认启动 LUMENWOOD · 萤林（传入 `?game=saltline` 或 `?game=breakwater` 可分别切换回归对照）。
 */

import { runGameApp } from './engine/runtime/app.js';
import { breakwaterGame } from './games/breakwater/index.js';
import { feForestGame } from './games/fe/index.js';
import { saltlineGame } from './games/saltline/index.js';

const params = new URLSearchParams(location.search);
const gameParam = params.get('game');
const selected = gameParam === 'saltline' ? saltlineGame : gameParam === 'breakwater' ? breakwaterGame : feForestGame;
runGameApp(selected);
