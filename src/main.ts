/**
 * Thin application entry point selecting GameDefinition:
 *  - default: `silentTideGame` (《无声之潮 · The Silent Tide》 Prologue + Chapter 1, supports `?chapter=0|1`)
 *  - `?game=fe`: `feForestGame` (LUMENWOOD 80-pt benchmark)
 *  - `?game=saltline`: `saltlineGame` (Saltline regression baseline)
 *  - `?game=breakwater`: `breakwaterGame`
 *
 * 薄应用入口：默认启动《无声之潮 · The Silent Tide》（保留 `?game=fe` / `?game=saltline` / `?game=breakwater` 切换）。
 */

import { runGameApp } from './engine/runtime/app.js';
import { breakwaterGame } from './games/breakwater/index.js';
import { feForestGame } from './games/fe/index.js';
import { saltlineGame } from './games/saltline/index.js';
import { silentTideGame } from './games/silent-tide/index.js';

const params = new URLSearchParams(location.search);
const gameParam = params.get('game');
const selected =
  gameParam === 'saltline'
    ? saltlineGame
    : gameParam === 'breakwater'
      ? breakwaterGame
      : gameParam === 'fe'
        ? feForestGame
        : silentTideGame;

runGameApp(selected);
