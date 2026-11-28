/**
 * Vein Breaker GameDefinition manifest mounting Direction C world, 3 mining weapons,
 * crystal-corrupted machines, and DSP audio runtime onto the generic engine.
 * Vein Breaker 游戏定义清单（阶段二 S1 垂直切片 + 双语支持）。
 */

import type { GameDefinition } from '../../engine/core/types.js';
import { createMineAudio } from './audio/mine-audio.js';
import { createMineBackdrop, showcaseMineBackdrop } from './backdrop/mine-backdrop.js';
import { getVbDict } from './config/i18n.js';
import { createCrystalMachines, showcaseCrystalMachines } from './enemies/crystal-machines.js';
import { createVeinGame } from './game/vein-game.js';
import { createMineGround, showcaseMineGround } from './ground/mine-ground.js';
import { createQuarryCavern, showcaseQuarryCavern } from './level/quarry-cavern.js';
import { createMineProps, showcaseMineProps } from './props/mine-props.js';
import { createMiningArsenal, showcaseMiningArsenal } from './weapon/mining-arsenal.js';

const enBoot = getVbDict('en').boot;
const zhBoot = getVbDict('zh-CN').boot;

export const veinBreakerGame: GameDefinition = {
  id: 'vein-breaker',
  name: 'Vein Breaker',
  localizedNames: {
    en: 'Vein Breaker',
    'zh-CN': 'Vein Breaker · 矿脉破壁者',
  },
  defaultSurface: 'concrete',
  wetnessControl: { outdoor: 1, indoor: 0.32 },
  bootSteps: enBoot,
  bootStepsByLocale: {
    en: enBoot,
    'zh-CN': zhBoot,
  },
  showcases: {
    level: { create: createQuarryCavern, showcase: showcaseQuarryCavern },
    backdrop: { create: createMineBackdrop, showcase: showcaseMineBackdrop },
    ground: { create: createMineGround, showcase: showcaseMineGround },
    weapon: { create: createMiningArsenal, showcase: showcaseMiningArsenal },
    enemies: { create: createCrystalMachines, showcase: showcaseCrystalMachines },
    props: { create: createMineProps, showcase: showcaseMineProps },
  },
  modules: {
    createLevel: createQuarryCavern,
    createBackdrop: createMineBackdrop,
    createGround: createMineGround,
    createProps: createMineProps,
    createWeapon: createMiningArsenal,
    createEnemies: createCrystalMachines,
    createAudio: createMineAudio,
    createGame: createVeinGame,
  },
};
