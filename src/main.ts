/**
 * Thin application entry point mounting the selected GameDefinition on the reusable engine.
 * 薄应用入口：向通用引擎挂载当前游戏定义（Saltline）。
 */

import { runGameApp } from './engine/runtime/app.js';
import { saltlineGame } from './games/saltline/index.js';

runGameApp(saltlineGame);
