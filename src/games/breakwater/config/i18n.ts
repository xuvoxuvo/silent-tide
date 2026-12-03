/**
 * Breakwater-09 bilingual (`zh-CN` / `en`) dictionary for menus, boot sequence, objectives, and Act 2 choice prompts.
 * 断潮 09 完整双语词典（Wave 1：启动文案、菜单设置、三幕目标、黑匣子旁白与双抉择界面）。
 */

import type { LocaleId } from '../../../engine/core/types.js';

export interface BwLocaleDict {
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
    deadObj: string;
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
  level: {
    objValve: string;
    objConsole: string;
    objExtract: string;
  };
  game: {
    objAct1: string;
    objAct2: string;
    objAct3Seal: string;
    objAct3Flood: string;
    promptValve: string;
    promptConsole: string;
    promptExtract: string;
    radioIntro: string;
    radioValveDone: string;
    radioEnteredHall: string;
    radioBlackbox: string;
    radioSealAlarm: string;
    radioFloodAlarm: string;
    radioExtracted: string;
    ratingSeal: string;
    ratingFlood: string;
    choiceTitle: string;
    choiceSub: string;
    choiceSealTitle: string;
    choiceSealDesc: string;
    choiceFloodTitle: string;
    choiceFloodDesc: string;
  };
}

const BW_ZH: BwLocaleDict = {
  locale: 'zh-CN',
  gameTitle: 'BREAKWATER-09 · 断潮 09',
  boot: {
    level: '正在浇筑潮汐巨坝与涡轮中控厅',
    backdrop: '正在架设 32 米旋转灯塔与体积光束',
    ground: '正在铺设暴雨混凝土水洼反射与海浪',
    fx: '正在装配粒子池与电弧特效',
    weapon: '正在装填应急战术装备',
    enemies: '正在扫描海工防线',
    ready: '登坝就绪',
  },
  menu: {
    eyebrowTag: '09',
    eyebrowUnit: '应急工程特勤 · 灰潮小队',
    eyebrowSub: '台风夜潮汐防洪枢纽',
    titleWord: 'BREAKWATER-09',
    premise: '台风夜「零号封潮协议」突然锁死大坝。穿过暴雨反光的混凝土坝面，杀入暖光涡轮中控厅揭开黑匣子真相，并在 45 秒警报中冲向北端栈桥撤离。',
    deploy: '登上巨坝',
    settings: '设置',
    controls: '按键说明',
    titleNote: '方向 A · 5 分钟暴雨电影感高光切片（Wave 1：完整大坝空间、平面倒影、旋转灯塔与室内外声画反差验收版）',
    legendTitle: '操作速览',
    pausedKicker: '行动暂缓',
    pausedHeading: '已暂停',
    resume: '继续行动',
    restart: '重新登坝',
    deadKicker: '信号中断',
    deadHeading: '特勤失联',
    deadTime: '行动耗时',
    deadObj: '完成节点',
    retry: '重新挑战',
    completeKicker: '09 号断潮站 · 成功登艇',
    completeHeading: '脱离险境',
    ratingLabel: '结局协议',
    defaultRating: '已撤离',
    statTime: '总耗时',
    statAcc: '命中率',
    statKills: '瘫痪机械',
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
    locTitle: '09 号断潮站 · 台风夜登坝栈台',
    locSub: '外部暴雨倾盆、水洼倒影与 32 米灯塔光束 ↔ 涡轮大厅暖琥珀回响',
    legendKeys: [
      ['移动', '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>'],
      ['视角', '鼠标移动'],
      ['开火 / 瞄准', '左键 / 右键'],
      ['EMP 脉冲雷', '<kbd>G</kbd> (Wave 2)'],
      ['操作阀门 / 控制台', '按 <kbd>E</kbd>'],
      ['跳跃 / 冲刺 / 下蹲', '<kbd>Space</kbd> / <kbd>Shift</kbd> / <kbd>C</kbd>'],
      ['暂停', '<kbd>Esc</kbd> 或 <kbd>P</kbd>'],
    ],
    legendGlanceTop: '<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 移动</span><span><kbd>左键</kbd> 射击</span><span><kbd>右键</kbd> 瞄准</span><span><kbd>E</kbd> 交互</span>',
    legendGlanceBot: '<span><kbd>Space</kbd> 跳跃</span><span><kbd>Shift</kbd> 冲刺</span><span><kbd>C</kbd> 下蹲</span><span><kbd>Esc</kbd> 暂停</span>',
  },
  level: {
    objValve: '1号泄压闸门 [E]',
    objConsole: '二层中控台 [E]',
    objExtract: '北侧接应快艇 [E]',
  },
  game: {
    objAct1: '沿暴雨坝道北进 · 在防爆门旁切断 1 号泄压闸门 [E]',
    objAct2: '推门进入涡轮中控厅 · 登上二层调取黑匣子并作出抉择 [E]',
    objAct3Seal: '【维持封潮】冷青锁死警报已触发！立刻冲向北侧接应快艇撤离 [E]',
    objAct3Flood: '【强制泄洪】猩红坍塌警报已触发！在溃坝前冲向北侧接应快艇撤离 [E]',
    promptValve: '[E] 切开 1 号外闸泄压阀',
    promptConsole: '[E] 接入二层中控双终端',
    promptExtract: '[E] 登上北端接应快艇撤离',
    radioIntro: '明灯：灰潮，外围气密阀锁死了。切开 1 号外闸，进涡轮厅强开总控。',
    radioValveDone: '灰潮：1 号外闸已切断，准备进入涡轮大厅。',
    radioEnteredHall: '系统：已进入 09 号涡轮大厅——雨水隔绝，检测到二层黑匣子残余录音。',
    radioBlackbox: '黑匣子遗言：“泄洪道下全是核冷却排污潮……明灯在瞒着你放水毁城！”',
    radioSealAlarm: '警告：零号封潮协议已锁死！请火速经北侧栈桥登艇撤离！',
    radioFloodAlarm: '警告：泄洪主闸强开！坝体结构将在 45 秒内失稳，全速北撤！',
    radioExtracted: '撤离成功！台风夜下的 09 号断潮站记录已封存。',
    ratingSeal: '封潮协议 · 保全城区',
    ratingFlood: '强开泄洪 · 冲出洪峰',
    choiceTitle: '零号总闸 · 最终协议抉择',
    choiceSub: '黑匣子证实泄洪会将含污潮水排向下游城区；但强开总闸能立刻打通航道。做出决定（快捷键 [1] / [2]）：',
    choiceSealTitle: '[1] 维持封潮（冷青警报）',
    choiceSealDesc: '永久锁死泄洪主闸，保全下游百万人口免遭排污侵袭。',
    choiceFloodTitle: '[2] 强制泄洪（猩红警报）',
    choiceFloodDesc: '强行全开泄洪总闸，执行财团调度指令并立刻迎战洪峰撤离。',
  },
};

const BW_EN: BwLocaleDict = {
  locale: 'en',
  gameTitle: 'BREAKWATER-09',
  boot: {
    level: 'Raising concrete dam & turbine hall',
    backdrop: 'Spinning up 32m volumetric lighthouse',
    ground: 'Flooding storm deck & wave shaders',
    fx: 'Arming particle & spark pools',
    weapon: 'Checking field gear',
    enemies: 'Scanning hydraulic grid',
    ready: 'Ready for boarding',
  },
  menu: {
    eyebrowTag: '09',
    eyebrowUnit: 'Storm Response · Ash Unit',
    eyebrowSub: 'Offshore Tidal Barrier Hub',
    titleWord: 'BREAKWATER-09',
    premise: 'Protocol Zero has locked Breakwater-09 amid a Category-5 typhoon. Cross the rain-slicked dam apron, breach the warm amber turbine hall, uncover the blackbox truth, and sprint the north pier to extract.',
    deploy: 'Board Dam',
    settings: 'Settings',
    controls: 'Controls',
    titleNote: 'Direction A · 5-Min Storm Highlight Slice (Wave 1: Spatial Architecture, Planar Reflections, Lighthouse Beam & Interior Contrast)',
    legendTitle: 'Controls at a glance',
    pausedKicker: 'Operation on hold',
    pausedHeading: 'Paused',
    resume: 'Resume',
    restart: 'Restart run',
    deadKicker: 'Ash down',
    deadHeading: 'Lost in the Storm',
    deadTime: 'Time elapsed',
    deadObj: 'Stage reached',
    retry: 'Retry',
    completeKicker: 'Station 09 · Extracted',
    completeHeading: 'Clear of the Surge',
    ratingLabel: 'Protocol',
    defaultRating: 'Extracted',
    statTime: 'Time',
    statAcc: 'Accuracy',
    statKills: 'Units disabled',
    statRetries: 'Retries',
    redeploy: 'Run Again',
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
    locTitle: 'Breakwater-09 · South Storm Apron',
    locSub: 'Gale-force rain & 32m lighthouse sweep outside — pressurized turbine hall ahead',
    legendKeys: [
      ['Move', '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>'],
      ['Look', 'Mouse'],
      ['Fire / Aim', 'LMB / RMB'],
      ['EMP Pulse', '<kbd>G</kbd> (Wave 2)'],
      ['Valve / Console', 'Press <kbd>E</kbd>'],
      ['Jump / Sprint / Crouch', '<kbd>Space</kbd> / <kbd>Shift</kbd> / <kbd>C</kbd>'],
      ['Pause', '<kbd>Esc</kbd> or <kbd>P</kbd>'],
    ],
    legendGlanceTop: '<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</span><span><kbd>LMB</kbd> Fire</span><span><kbd>RMB</kbd> Aim</span><span><kbd>E</kbd> Interact</span>',
    legendGlanceBot: '<span><kbd>Space</kbd> Jump</span><span><kbd>Shift</kbd> Sprint</span><span><kbd>C</kbd> Crouch</span><span><kbd>Esc</kbd> Pause</span>',
  },
  level: {
    objValve: 'Valve-01 [E]',
    objConsole: 'Dual Console [E]',
    objExtract: 'North Boat [E]',
  },
  game: {
    objAct1: 'Advance North across the storm deck · Cut Valve-01 by the blast door [E]',
    objAct2: 'Enter the Turbine Hall · Climb to the Dual Console to inspect the blackbox [E]',
    objAct3Seal: 'SEAL PROTOCOL ENGAGED — Sprint the North Pier to extract! [E]',
    objAct3Flood: 'SPILLWAY BREACH CRITICAL — Outrun the surge to the North Pier boat! [E]',
    promptValve: '[E] Cut Exterior Lock Valve-01',
    promptConsole: '[E] Access Mezzanine Dual Console',
    promptExtract: '[E] Board Extraction Boat',
    radioIntro: 'Beacon: Ash, the perimeter lock is jammed. Cut Valve-01 and force the turbine console.',
    radioValveDone: 'Ash: Valve-01 clear. Entering the Turbine Hall now.',
    radioEnteredHall: 'SYSTEM: Pressurized interior — storm sealed out. Blackbox recording detected upstairs.',
    radioBlackbox: 'ENGINEER LOG: "The floodgates hold nuclear cooling runoff... Beacon lied to save the shipping lane!"',
    radioSealAlarm: 'ALERT: Seal Protocol locked. Head north down the spillway pier immediately!',
    radioFloodAlarm: 'ALERT: Main spillway forced open! Dam collapse imminent — sprint to the boat!',
    radioExtracted: 'Extracted cleanly. Breakwater-09 telemetry logged.',
    ratingSeal: 'SEALED · CITY SAVED',
    ratingFlood: 'FLOODED · LANE OPEN',
    choiceTitle: 'MAIN FLOODGATE · FINAL PROTOCOL',
    choiceSub: 'The blackbox proves opening the gates dumps contaminated runoff onto the harbor city. Choose ([1] or [2]):',
    choiceSealTitle: '[1] MAINTAIN SEAL (Cyan Alert)',
    choiceSealDesc: 'Lock the main floodgates shut to shield the downstream city from toxic surge.',
    choiceFloodTitle: '[2] FORCE FLOODGATE (Crimson Alert)',
    choiceFloodDesc: 'Override safety locks to purge the reservoir as Beacon ordered.',
  },
};

export function getBwDict(locale: LocaleId): BwLocaleDict {
  return locale === 'zh-CN' ? BW_ZH : BW_EN;
}
