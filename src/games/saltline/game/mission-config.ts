/**
 * Hardcoded Saltline mission tuning, compass sector labels, and Control radio lines.
 * 隔离的 Saltline 关卡流配置、罗盘方位词与控制室无线电对白（阶段二矿洞循环可整体替换）。
 */

import type { GameFlowConfig } from '../../../engine/core/types.js';

export const GAME_FLOW: GameFlowConfig = {
  introSeconds: 3.5,
  retryIntroSeconds: 1.3,
  interactRange: 2.2,
  interactFacing: 0.45,
  cutSeconds: 2.4,
  patrol: {
    gull: 2,
    hound: 1,
  },
  waves: [
    { gull: 3, hound: 1 },
    { gull: 3, hound: 2 },
    { gull: 4, hound: 3 },
  ],
  maxAlive: 9,
  spawnStagger: 0.85,
  spawnFar: 18,
  pursuitEvery: 7,
  pursuitMinAlive: 4,
  pursuitExtra: 5,
  titleSpeed: 1.15,
  titleFov: 50,
};

export const COMPASS_SECTORS: readonly string[] = [
  'NORTH',
  'NORTH-EAST',
  'EAST',
  'SOUTH-EAST',
  'SOUTH',
  'SOUTH-WEST',
  'WEST',
  'NORTH-WEST',
];

export const RADIO_LINES = {
  intro: 'Breacher, this is Control. The Harbormaster holds the berth. Cut its three uplinks \u2014 yard, shed, quay.',
  contact: 'It has seen you. Gulls fly, Hounds walk. Put them down.',
  cut: [
    'One relay dark. It felt that \u2014 machines inbound.',
    'Two dark. It is throwing everything it has left at you.',
  ],
  all: 'All three dark. The boat is holding at the quay ladder, south end. Run.',
  low: 'You are hit hard. Get behind steel and breathe.',
  done: 'Breacher is aboard. Saltline is dark. Good work.',
};
