/**
 * Thin re-export bridge avoiding circular typing imports between fe-game and fe-world.
 * 轻量桥接模块，供 fe-game 读取地形高度与关卡类型。
 */

export { feTerrainHeight } from './fe-terrain.js';
export type { FeLevelModule } from './fe-world.js';
