/**
 * Bilingual (`zh-CN` / `en`) dictionary for Vein Breaker menus, HUD, relics, objectives, and combat prompts.
 * Vein Breaker 完整双语词典：覆盖启动提示、菜单设置、采矿 HUD、三选一遗物、目标与战斗播报。
 */

import type { LocaleId } from '../../../engine/core/types.js';

export interface VbRelicCopy {
  id: string;
  name: string;
  shortName: string;
  desc: string;
}

export interface VbLocaleDict {
  locale: LocaleId;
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
    eyebrowTag: string;
    eyebrowUnit: string;
    eyebrowSub: string;
    titleWord: string;
    premise: string;
    deploy: string;
    settings: string;
    controls: string;
    titleNote: string;
    legendTitle: string;
    pausedKicker: string;
    pausedHeading: string;
    resume: string;
    restart: string;
    deadKicker: string;
    deadHeading: string;
    deadTime: string;
    deadOre: string;
    retry: string;
    completeKicker: string;
    completeHeading: string;
    ratingLabel: string;
    defaultRating: string;
    statTime: string;
    statAcc: string;
    statKills: string;
    statRetries: string;
    redeploy: string;
    close: string;
    tabSettings: string;
    tabControls: string;
    qualityLabel: string;
    qualityNames: Record<'low' | 'medium' | 'high' | 'ultra', string>;
    langLabel: string;
    langAuto: string;
    langZh: string;
    langEn: string;
    sensLabel: string;
    invertLabel: string;
    off: string;
    volLabel: string;
    fovLabel: string;
    displayLabel: string;
    enterFullscreen: string;
    kbHeading: string;
    locTitle: string;
    locSub: string;
    legendKeys: Array<[string, string]>;
    legendGlanceTop: string;
    legendGlanceBot: string;
  };
  hud: {
    threatTitle: string;
    threatNames: readonly [string, string, string, string];
    o2Cavern: string;
    o2Surface: string;
    oreLabel: string;
    podCost: (n: number) => string;
    veinLabel: string;
    relicNone: string;
    relicList: (items: string) => string;
    weaponTabs: readonly [string, string, string];
    weaponNames: readonly [string, string, string];
    heatFmt: (pct: number) => string;
    overheatFmt: (pct: number) => string;
    podModalKicker: string;
    podModalTitle: string;
    stacksFmt: (n: number) => string;
  };
  game: {
    objective: string;
    podObjectiveLabel: string;
    seamObjectiveLabel: string;
    beaconObjectiveLabel: string;
    podPrompt: (ore: number, cost: number) => string;
    beaconPrompt: string;
    beaconIdle: string;
    beaconFight: (sec: number) => string;
    beaconHold: (sec: number) => string;
    beaconActivatedMsg: string;
    relicInstalledMsg: (name: string) => string;
    ratingMaster: string;
    ratingClear: string;
  };
  relics: readonly VbRelicCopy[];
}

const VB_ZH: VbLocaleDict = {
  locale: 'zh-CN',
  gameTitle: 'VEIN BREAKER · 矿脉破壁者',
  boot: {
    level: '正在雕刻玄武岩矿场与地下晶窟',
    backdrop: '正在架设矿区桁架巨型吊机',
    ground: '正在铺设暴雨湿地反射层',
    fx: '正在装配矿石碎块与火球粒子池',
    weapon: '正在校准凿岩机 / 震荡重炮 / 切割钻束',
    enemies: '正在唤醒晶蚀矿机巡逻队',
    ready: '破壁就绪',
  },
  menu: {
    eyebrowTag: 'S1',
    eyebrowUnit: '破壁特遣队 · 07 号采石矿区',
    eyebrowSub: '暴雨露天表层 & 地下发光晶窟',
    titleWord: 'VEIN BREAKER',
    premise: '炸穿发光矿脉晶壁，深入被淹没的地下晶窟！打碎富矿触发遗物连锁，在地震威胁升级或晶窟氧气耗尽前启动信标撤离。',
    deploy: '开始下潜',
    settings: '设置',
    controls: '按键说明',
    titleNote: '[1] 脉冲凿岩机 · [2] 液压震荡重炮 · [3] 聚能切割钻束 · [R] 主动散热 · [E] 补给舱与信标',
    legendTitle: '操作速览',
    pausedKicker: '下潜暂停',
    pausedHeading: '已暂停',
    resume: '继续战斗',
    restart: '重新下潜',
    deadKicker: '破壁手阵亡',
    deadHeading: '塌方 / 缺氧危机',
    deadTime: '存活时间',
    deadOre: '已采集矿石 / 破坏矿块',
    retry: '再次尝试',
    completeKicker: '07 号矿区 · 撤离成功',
    completeHeading: '矿脉已封控',
    ratingLabel: '评价',
    defaultRating: '满载而归',
    statTime: '耗时',
    statAcc: '命中率',
    statKills: '击毁矿机',
    statRetries: '重试次数',
    redeploy: '再次出击',
    close: '关闭',
    tabSettings: '设置',
    tabControls: '按键',
    qualityLabel: '画质等级',
    qualityNames: { low: '低', medium: '中', high: '高', ultra: '极高' },
    langLabel: '语言 / Language',
    langAuto: '自动',
    langZh: '中文',
    langEn: 'EN',
    sensLabel: '鼠标灵敏度',
    invertLabel: '反转 Y 轴',
    off: '关闭',
    volLabel: '主音量',
    fovLabel: '视野角度 (FOV)',
    displayLabel: '显示模式',
    enterFullscreen: '进入全屏',
    kbHeading: '键盘与鼠标',
    locTitle: '07 号采石矿区 · 玄武岩台地与地下晶窟',
    locSub: '破壁特遣队 — 外部暴雨狂作，洞内富矿与稀薄氧气并存',
    legendKeys: [
      ['移动', '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>'],
      ['切换武器', '<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> 或 <kbd>Q</kbd>'],
      ['开火 / 破壁', '鼠标左键'],
      ['主动散热', '<kbd>R</kbd>'],
      ['补给舱 / 信标', '按 <kbd>E</kbd>'],
      ['跳跃 / 冲刺', '<kbd>Space</kbd> / <kbd>Shift</kbd>'],
      ['暂停', '<kbd>Esc</kbd> 或 <kbd>P</kbd>'],
    ],
    legendGlanceTop: '<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 移动</span><span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> 切枪</span><span><kbd>左键</kbd> 破壁</span><span><kbd>R</kbd> 散热</span><span><kbd>E</kbd> 交互</span>',
    legendGlanceBot: '<span><kbd>Space</kbd> 跳跃</span><span><kbd>Shift</kbd> 冲刺</span><span><kbd>C</kbd> 下蹲</span><span><kbd>Esc</kbd> 暂停</span>',
  },
  hud: {
    threatTitle: '地震威胁',
    threatNames: ['平静', '微震', '震涌', '危急'],
    o2Cavern: '晶窟氧气（消耗中）',
    o2Surface: '地表氧气（安全）',
    oreLabel: '矿石',
    podCost: (n) => `(补给舱 ${n})`,
    veinLabel: '矿脉',
    relicNone: '遗物：无（前往补给舱 [E]）',
    relicList: (items) => `遗物：${items}`,
    weaponTabs: ['[1] 凿岩机', '[2] 震荡炮', '[3] 切割束'],
    weaponNames: ['脉冲凿岩机', '液压震荡重炮', '聚能切割钻束'],
    heatFmt: (pct) => `热量 ${pct}%`,
    overheatFmt: (pct) => `过热 ${pct}% (冷却中)`,
    podModalKicker: '补给舱终端 · 三选一强化',
    podModalTitle: '矿脉破坏触发遗物',
    stacksFmt: (n) => `[${n}]`,
  },
  game: {
    objective: '轰开前方发光晶脉破壁进洞 · 收集矿石解锁补给舱与信标 [E]',
    podObjectiveLabel: '补给舱 [E]',
    seamObjectiveLabel: '晶脉破壁口',
    beaconObjectiveLabel: '共振信标 [E]',
    podPrompt: (ore, cost) => `[E] 启动补给舱 (${ore}/${cost} 矿石)`,
    beaconPrompt: '[E] 激活共振钻井信标',
    beaconIdle: '准备就绪后前往共振钻井信标 [E] 触发决战',
    beaconFight: (sec) => `信标充能：击败狂暴首领钻地兽 (${sec}s)`,
    beaconHold: (sec) => `信标充能：守住防线 ${sec}s`,
    beaconActivatedMsg: '共振钻井信标已激活 — 击败首领钻地兽并守住阵地！',
    relicInstalledMsg: (name) => `已安装遗物：${name}`,
    ratingMaster: '破壁大师',
    ratingClear: '清剿完成',
  },
  relics: [
    {
      id: 'shard_burst',
      name: '弹射晶刺',
      shortName: '晶刺',
      desc: '打碎任意矿石或晶块时，向周围敌人发射 2 枚追踪晶刺（每层 +2 枚）。',
    },
    {
      id: 'resonant_chain',
      name: '同频传导',
      shortName: '传导',
      desc: '爆炸半径每层 +20%，击碎矿脉将连锁引爆 2.2m 内邻近矿块。',
    },
    {
      id: 'kinetic_orbit',
      name: '动能磁环',
      shortName: '磁环',
      desc: '磁吸范围每层 +2.5m；拾取矿石立即散热 14% 并回复 3 点生命。',
    },
    {
      id: 'thermal_overdrive',
      name: '赤热超载',
      shortName: '超载',
      desc: '武器热量超过 60% 时，每层提升 45% 采矿与武器伤害。',
    },
  ],
};

const VB_EN: VbLocaleDict = {
  locale: 'en',
  gameTitle: 'Vein Breaker',
  boot: {
    level: 'Carving quarry & crystal cavern',
    backdrop: 'Raising quarry cranes',
    ground: 'Flooding basalt apron',
    fx: 'Arming crystal debris pools',
    weapon: 'Calibrating jackhammer, cannon & cutter',
    enemies: 'Waking crystal-corrupted machines',
    ready: 'Ready to breach',
  },
  menu: {
    eyebrowTag: 'S1',
    eyebrowUnit: 'Breach Unit · Quarry Sector 07',
    eyebrowSub: 'Storm Apron & Crystal Cavern',
    titleWord: 'VEIN BREAKER',
    premise: 'Blast straight through glowing cliff seams into flooded crystal caverns. Shatter ore veins to trigger relic chains before seismic threat or cavern O2 claims you.',
    deploy: 'Deploy',
    settings: 'Settings',
    controls: 'Controls',
    titleNote: '[1] Pulse Jackhammer · [2] Seismic Cannon · [3] Plasma Cutter · [R] Vent Heat · [E] Supply Pod & Beacon',
    legendTitle: 'Controls at a glance',
    pausedKicker: 'Descent on hold',
    pausedHeading: 'Paused',
    resume: 'Resume',
    restart: 'Restart run',
    deadKicker: 'Breacher down',
    deadHeading: 'Cave-In / Hypoxia',
    deadTime: 'Time survived',
    deadOre: 'Ore collected / Blocks',
    retry: 'Retry',
    completeKicker: 'Sector 07 · Extracted',
    completeHeading: 'Vein Secured',
    ratingLabel: 'Rating',
    defaultRating: 'Rich Haul',
    statTime: 'Time',
    statAcc: 'Accuracy',
    statKills: 'Machines broken',
    statRetries: 'Retries',
    redeploy: 'Next Dive',
    close: 'Close',
    tabSettings: 'Settings',
    tabControls: 'Controls',
    qualityLabel: 'Graphics quality',
    qualityNames: { low: 'low', medium: 'medium', high: 'high', ultra: 'ultra' },
    langLabel: 'Language / 语言',
    langAuto: 'Auto',
    langZh: '中文',
    langEn: 'EN',
    sensLabel: 'Mouse sensitivity',
    invertLabel: 'Invert Y',
    off: 'Off',
    volLabel: 'Master volume',
    fovLabel: 'Field of view',
    displayLabel: 'Display',
    enterFullscreen: 'Enter fullscreen',
    kbHeading: 'Keyboard · Mouse',
    locTitle: 'Quarry Sector 07 · Basalt Bench & Crystal Cavern',
    locSub: 'Breach Unit — Storm outside, rich ore & thinning O2 inside',
    legendKeys: [
      ['Move', '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>'],
      ['Switch Weapon', '<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> or <kbd>Q</kbd>'],
      ['Fire / Carve', 'Left click'],
      ['Vent Heat', '<kbd>R</kbd>'],
      ['Pod / Beacon', 'Press <kbd>E</kbd>'],
      ['Jump / Sprint', '<kbd>Space</kbd> / <kbd>Shift</kbd>'],
      ['Pause', '<kbd>Esc</kbd> or <kbd>P</kbd>'],
    ],
    legendGlanceTop: '<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</span><span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> Weapons</span><span><kbd>LMB</kbd> Fire/Carve</span><span><kbd>R</kbd> Vent Heat</span><span><kbd>E</kbd> Interact</span>',
    legendGlanceBot: '<span><kbd>Space</kbd> Jump</span><span><kbd>Shift</kbd> Sprint</span><span><kbd>C</kbd> Crouch</span><span><kbd>Esc</kbd> Pause</span>',
  },
  hud: {
    threatTitle: 'Seismic Threat',
    threatNames: ['CALM', 'TREMORS', 'SURGE', 'CRITICAL'],
    o2Cavern: 'Cavern O2 (DRAIN)',
    o2Surface: 'Surface O2 (SAFE)',
    oreLabel: 'ORE',
    podCost: (n) => `(Pod ${n})`,
    veinLabel: 'VEIN',
    relicNone: 'Relics: none (Check Supply Pod [E])',
    relicList: (items) => `Relics: ${items}`,
    weaponTabs: ['[1] JACKHAMMER', '[2] SEISMIC', '[3] PLASMA'],
    weaponNames: ['PULSE JACKHAMMER', 'SEISMIC CANNON', 'PLASMA CUTTER'],
    heatFmt: (pct) => `HEAT ${pct}%`,
    overheatFmt: (pct) => `OVERHEAT ${pct}% (WAIT)`,
    podModalKicker: 'Supply Pod Terminal · Pick 1 Relic',
    podModalTitle: 'Destruction Proc Upgrade',
    stacksFmt: (n) => `[${n}]`,
  },
  game: {
    objective: 'Blast glowing crystal seams to breach cavern · Collect ore for Pod & Beacon [E]',
    podObjectiveLabel: 'Supply Pod [E]',
    seamObjectiveLabel: 'Breach Seam',
    beaconObjectiveLabel: 'Drill Beacon [E]',
    podPrompt: (ore, cost) => `[E] Supply Pod (${ore}/${cost} Ore)`,
    beaconPrompt: '[E] Activate Resonant Drill Beacon',
    beaconIdle: 'Move to Drill Beacon [E] when ready for Finale',
    beaconFight: (sec) => `BEACON: Defeat Alpha Drill Hound (${sec}s)`,
    beaconHold: (sec) => `BEACON: Hold Perimeter ${sec}s`,
    beaconActivatedMsg: 'DRILL BEACON ACTIVE — Defeat the Alpha Drill Hound & Hold Out!',
    relicInstalledMsg: (name) => `Installed relic: ${name}`,
    ratingMaster: 'MASTER BREAKER',
    ratingClear: 'CLEAR',
  },
  relics: [
    {
      id: 'shard_burst',
      name: 'Shard Burst',
      shortName: 'Shards',
      desc: 'Breaking ANY ore or crystal block fires 2 homing crystal shards (+2/stack) into nearby enemies.',
    },
    {
      id: 'resonant_chain',
      name: 'Resonant Chain',
      shortName: 'Chain',
      desc: 'Explosion radius +20%/stack and shattering ore triggers secondary chain blasts across 2.2m neighbors.',
    },
    {
      id: 'kinetic_orbit',
      name: 'Kinetic Orbit',
      shortName: 'Orbit',
      desc: 'Magnet radius +2.5m/stack; collecting ore cools weapon heat by 14% and restores 3 HP.',
    },
    {
      id: 'thermal_overdrive',
      name: 'Thermal Overdrive',
      shortName: 'Overdrive',
      desc: '+45% mining & weapon damage per stack whenever heat exceeds 60%.',
    },
  ],
};

export function getVbDict(locale: LocaleId): VbLocaleDict {
  return locale === 'zh-CN' ? VB_ZH : VB_EN;
}
