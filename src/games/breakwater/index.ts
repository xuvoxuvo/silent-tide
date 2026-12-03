/**
 * Breakwater-09 GameDefinition manifest mounting the stormy tidal dam, volumetric lighthouse,
 * real planar puddle reflections, 12 sculpted props, bilingual UI & WebAudio DSP onto the reusable engine.
 * 断潮 09 游戏清单元：挂载 5 分钟暴雨巨坝切片全部模块与 ?show= 展台。
 */

import type { GameDefinition } from '../../engine/core/types.js';
import { createDamAudio } from './audio/dam-audio.js';
import { createDamBackdrop, showcaseMineBackdrop } from './backdrop/dam-backdrop.js';
import { getBwDict } from './config/i18n.js';
import { createDamEnemies, showcaseDamEnemies } from './enemies/dam-enemies.js';
import { createDamGame } from './game/dam-game.js';
import { createDamGround, showcaseDamGround } from './ground/dam-ground.js';
import { createDamLevel, showcaseDamLevel } from './level/dam-level.js';
import { createDamProps, showcaseDamProps } from './props/dam-props.js';
import { createDamWeapon, showcaseDamWeapon } from './weapon/dam-weapon.js';

const enBoot = getBwDict('en').boot;
const zhBoot = getBwDict('zh-CN').boot;

export const breakwaterGame: GameDefinition = {
  id: 'breakwater-09',
  name: 'BREAKWATER-09',
  localizedNames: {
    en: 'BREAKWATER-09',
    'zh-CN': 'BREAKWATER-09 · 断潮 09',
  },
  defaultSurface: 'concrete',
  wetnessControl: { outdoor: 1, indoor: 0.22 },
  bootSteps: enBoot,
  bootStepsByLocale: {
    en: enBoot,
    'zh-CN': zhBoot,
  },
  showcases: {
    level: { create: createDamLevel, showcase: showcaseDamLevel },
    backdrop: { create: createDamBackdrop, showcase: showcaseMineBackdrop },
    ground: { create: createDamGround, showcase: showcaseDamGround },
    weapon: { create: createDamWeapon, showcase: showcaseDamWeapon },
    enemies: { create: createDamEnemies, showcase: showcaseDamEnemies },
    props: { create: createDamProps, showcase: showcaseDamProps },
  },
  modules: {
    createLevel: createDamLevel,
    createBackdrop: createDamBackdrop,
    createGround: createDamGround,
    createProps: createDamProps,
    createWeapon: createDamWeapon,
    createEnemies: createDamEnemies,
    createAudio: createDamAudio,
    createGame: createDamGame,
  },
};
