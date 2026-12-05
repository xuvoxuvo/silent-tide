/**
 * Bilingual poetic dictionary for 《The Fish · 黄金之钟》.
 * Preserves the exact poetic lines from the 2018 original concept post.
 */

import type { LocaleId } from '../../../engine/core/types.js';

export interface FishDict {
  gameTitle: string;
  boot: {
    level: string;
    backdrop: string;
    ground: string;
    fx: string;
    weapon: string;
    enemies: string;
    ready: string;
  };
  menu: {
    titleWord: string;
    eyebrowTag: string;
    eyebrowUnit: string;
    eyebrowSub: string;
    premise: string;
    deploy: string;
    titleNote: string;
    legendGlanceTop: string;
    legendGlanceBot: string;
    legendKeys: Array<[string, string]>;
    locTitle: string;
    locSub: string;
  };
  hud: {
    prologueHint: string;
    ch1Hint: string;
    chapterSwitch: string;
    pulseActive: string;
  };
  toast: {
    stonesRaised: string;
    reachTree: string;
    veinsRevealed: string;
    archOpened: string;
    ch1Complete: string;
  };
}

const EN: FishDict = {
  gameTitle: 'The Fish · The Golden Bell',
  boot: {
    level: 'Awakening the dream lake…',
    backdrop: 'Folding silver origami canopy…',
    ground: 'Tracing hidden veins beneath the village…',
    fx: 'Calling the white light-fish flock…',
    weapon: 'Tuning Echo & Pulse resonance…',
    enemies: 'Listening to the quiet villagers…',
    ready: 'Ready to depart',
  },
  menu: {
    titleWord: 'THE FISH',
    eyebrowTag: 'PROLOGUE + CH.1',
    eyebrowUnit: 'FIRST-PERSON NARRATIVE PUZZLE',
    eyebrowSub: 'WEBGL2 HDR · ORI × FE',
    premise:
      '“Walk alone across a vast land, following the dream and your own answer, to ring the Golden Bell at century’s end.”',
    deploy: 'Step Into the Dream',
    titleNote: 'Left Click / E: Call the Fish (Echo) · Hold Right Click / Q: Listen (Pulse) · 1 / 2: Switch Chapter',
    legendGlanceTop: 'WASD Move · Space Jump',
    legendGlanceBot: 'LMB/E Echo · RMB/Q Pulse · 1/2 Chapter',
    legendKeys: [
      ['W A S D / Shift', 'Walk / Gentle Sprint'],
      ['Space', 'Jump across stones & broken wall'],
      ['Left Click / E', 'Echo — call white light-fish & awaken runes'],
      ['Hold Right Click / Q', 'Pulse — hear the earth’s heartbeat & hidden veins'],
      ['1 / 2', 'Jump to Prologue (Dream) or Chapter 1 (Departure)'],
      ['F / Esc', 'Clean Sightseeing View / Pause'],
    ],
    locTitle: 'THE FISH · GOLDEN BELL',
    locSub: 'Prologue: The Dream → Chapter 1: Departure',
  },
  hud: {
    prologueHint: 'WASD Move · Mouse Look · Left Click / E: Call the Fish (Echo) · [1/2] Switch Chapter · F: Pure View',
    ch1Hint: 'WASD Move · Space Jump · Hold Right Click / Q: Listen (Pulse) · Left Click / E: Echo · [1/2] Chapter',
    chapterSwitch: 'Prologue / Ch.1',
    pulseActive: 'Listening to the heartbeat beneath the earth…',
  },
  toast: {
    stonesRaised: 'Light-fish woke the submerged stepping stones — cross to the silver tree.',
    reachTree: 'The white fish scatter toward the golden peak in the north…',
    veinsRevealed: 'Three silver-blue veins pulse through the alley toward a hidden arch beyond the broken wall.',
    archOpened: 'The ancient rune arch awakens — step beyond the village to begin your journey.',
    ch1Complete: 'Chapter 1 Complete · Beyond the gate lies Chapter 2: The Dark Forest.',
  },
};

const ZH: FishDict = {
  gameTitle: 'The Fish · 黄金之钟',
  boot: {
    level: '唤醒星夜心海浅湖…',
    backdrop: '编织银白折纸巨树与极光…',
    ground: '勾勒晨雾村落与隐形鱼脉…',
    fx: '召来湖心白色光鱼群流…',
    weapon: '调谐轻唤与沉息共鸣…',
    enemies: '倾听沉睡村落的无声低语…',
    ready: '准备踏出第一步',
  },
  menu: {
    titleWord: '黄金之钟',
    eyebrowTag: '序章 · 梦 + 第一章 · 起点',
    eyebrowUnit: '第一人称沉浸叙事解谜',
    eyebrowSub: 'THE FISH · WEBGL2 HDR',
    premise: '“孤身行走在广袤的大地，遵循梦境的指示和内心的答案，在世纪之末敲响黄金之钟。”',
    deploy: '步入梦境',
    titleNote: '左键 / E：轻唤唤鱼 · 长按右键 / Q：沉息听鱼 · 数字键 1 / 2：随时切换序章与第一章',
    legendGlanceTop: 'WASD 漫步 · 空格 跳跃',
    legendGlanceBot: '左键/E 轻唤 · 右键/Q 沉息 · 1/2 切章',
    legendKeys: [
      ['W A S D / Shift', '漫步 / 轻快奔跑'],
      ['空格 Space', '跳跃（跨越 2.2m 断墙与踏脚石）'],
      ['左键 / E', '轻唤 · 唤鱼（唤醒沉石、点亮符文与光鱼指引）'],
      ['长按 右键 / Q', '沉息 · 听鱼（聆听 6 秒巨鱼心跳、显露隐形银蓝脉络）'],
      ['数字键 1 / 2', '随时切换 序章·梦 / 第一章·起点'],
      ['F / Esc', '隐藏提示纯净观景 / 暂停'],
    ],
    locTitle: 'THE FISH · 黄金之钟',
    locSub: '序章·梦 → 第一章·起点',
  },
  hud: {
    prologueHint: 'WASD 漫步 · 鼠标环顾 · 左键 / E：轻唤唤鱼 · [1/2] 切换序章/第一章 · F：纯净观景',
    ch1Hint: 'WASD 漫步 · 空格 跳跃 · 长按 右键 / Q：沉息听鱼 · 左键 / E：轻唤 · [1/2] 切章',
    chapterSwitch: '序章 / 第一章',
    pulseActive: '正在聆听大地深处的心跳……',
  },
  toast: {
    stonesRaised: '白色光鱼唤醒了水底沉石——踏石走向湖心巨树。',
    reachTree: '无数白光鱼散开，游向北方地平线上的金色尖峰……',
    veinsRevealed: '三条银蓝鱼脉亮起——循脉穿过后巷、跃过断墙，寻找枯藤掩盖的古老拱门。',
    archOpened: '古老石拱门符文已点亮——穿过拱门，正式踏出旅途的第一步。',
    ch1Complete: '第一章 · 起点 完成！前方即是第二章 · 黑暗森林（可按 1 重温序章）。',
  },
};

export function getFishDict(locale: LocaleId): FishDict {
  return locale === 'zh-CN' ? ZH : EN;
}
