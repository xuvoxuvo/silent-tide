/**
 * Bilingual (`zh-CN` / `en`) dictionary for LUMENWOOD · 萤林 (Fe-style Nordic Origami Forest benchmark).
 * 《Fe》风格北欧荧光森林样板间双语词典。
 */

import type { LocaleId, UserSettings } from '../../../engine/core/types.js';

type QualityKey = Exclude<UserSettings['quality'], 'auto'>;

export interface FeLocaleDict {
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
    settings: string;
    controls: string;
    titleNote: string;
    legendTitle: string;
    legendGlanceTop: string;
    legendGlanceBot: string;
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
    tabSettings: string;
    tabControls: string;
    close: string;
    langLabel: string;
    langAuto: string;
    langZh: string;
    langEn: string;
    qualityLabel: string;
    qualityNames: Record<QualityKey, string>;
    sensLabel: string;
    invertLabel: string;
    off: string;
    on: string;
    volLabel: string;
    fovLabel: string;
    displayLabel: string;
    enterFullscreen: string;
    kbHeading: string;
    legendKeys: ReadonlyArray<[string, string]>;
    locTitle: string;
    locSub: string;
  };
  hud: {
    hint: string;
    singPrompt: string;
    treeLabel: string;
  };
}

const EN: FeLocaleDict = {
  gameTitle: 'LUMENWOOD · Fe-Style Forest Showcase',
  boot: {
    level: 'Folding origami valley…',
    backdrop: 'Raising Nordic twilight sky…',
    ground: 'Filling mirror crystal brook…',
    fx: 'Scattering glowing forest spores…',
    weapon: 'Tuning harmonic voice…',
    enemies: 'Waking Silent sentinels…',
    ready: 'Ready',
  },
  menu: {
    titleWord: 'LUMENWOOD',
    eyebrowTag: 'VISUAL BENCHMARK',
    eyebrowUnit: 'FE-INSPIRED ORIGAMI FOREST',
    eyebrowSub: 'WEBGL2 HDR + CUSTOM GLSL',
    premise: 'A walkable Nordic bioluminescent origami valley: layered violet mist, glowing flora, circling spirit birds, the Silent Ones, and the Giant Spirit Tree.',
    deploy: 'Enter Forest',
    settings: 'Settings',
    controls: 'Controls',
    titleNote: 'WASD Move · Mouse Look · Left Click / E Sing Resonance · F Toggle Hint',
    legendTitle: 'Quick controls',
    legendGlanceTop: 'WASD · Shift Sprint · Space Jump',
    legendGlanceBot: 'Click / E Sing · F Clean View',
    pausedKicker: 'SANCTUARY PAUSED',
    pausedHeading: 'Resonance Held',
    resume: 'Return to Forest',
    restart: 'Reset Viewpoint',
    deadKicker: 'SILENCE',
    deadHeading: 'Light Faded',
    deadTime: 'Time',
    deadObj: 'Echoes',
    retry: 'Awaken Again',
    completeKicker: 'HARMONY',
    completeHeading: 'Valley Explored',
    ratingLabel: 'Echoes',
    defaultRating: 'Pure',
    statTime: 'Time',
    statAcc: 'Resonance',
    statKills: 'Echoes',
    statRetries: 'Resets',
    redeploy: 'Explore Again',
    tabSettings: 'Settings',
    tabControls: 'Controls',
    close: 'Close',
    langLabel: 'Language',
    langAuto: 'Auto',
    langZh: '简体中文',
    langEn: 'English',
    qualityLabel: 'Quality',
    qualityNames: { low: 'Low', medium: 'Med', high: 'High', ultra: 'Ultra' },
    sensLabel: 'Sensitivity',
    invertLabel: 'Invert Y',
    off: 'Off',
    on: 'On',
    volLabel: 'Volume',
    fovLabel: 'Field of View',
    displayLabel: 'Display',
    enterFullscreen: 'Fullscreen',
    kbHeading: 'Keyboard & Mouse',
    legendKeys: [
      ['WASD', 'Walk through valley'],
      ['Shift', 'Glide faster'],
      ['Space', 'Jump / Cross brook stones'],
      ['Click / E', 'Sing luminous resonance wave'],
      ['F', 'Toggle HUD hints (screenshot mode)'],
      ['Esc', 'Pause / Settings'],
    ],
    locTitle: 'LUMENWOOD',
    locSub: 'NORDIC TWILIGHT SANCTUARY',
  },
  hud: {
    hint: 'Click / E: Sing Resonance Wave  ·  WASD: Walk  ·  F: Hide UI  ·  Esc: Menu',
    singPrompt: 'SINGING RESONANCE',
    treeLabel: 'Spirit Tree Sanctuary',
  },
};

const ZH: FeLocaleDict = {
  gameTitle: 'LUMENWOOD · 萤林（《Fe》美术样板间）',
  boot: {
    level: '正在折叠北欧折纸山谷…',
    backdrop: '正在升起靛紫极光天穹…',
    ground: '正在注入镜面荧光溪流…',
    fx: '正在播撒漂浮孢子光尘…',
    weapon: '正在调谐声波共鸣…',
    enemies: '正在唤醒寂静者哨兵…',
    ready: '林间已苏醒',
  },
  menu: {
    titleWord: '萤 林',
    eyebrowTag: '美术风格验货样板间',
    eyebrowUnit: '《Fe》灵感 · 北欧荧光折纸林',
    eyebrowSub: 'WEBGL2 HDR + 原创 GLSL',
    premise: '可自由漫步的北欧荧光折纸山谷：多层紫青大气雾、摇曳发光植被、盘旋折纸灵鸟、寂静者哨站与巨型发光圣树。',
    deploy: '进入森林',
    settings: '画质与语言',
    controls: '操作说明',
    titleNote: 'WASD 漫步 · 鼠标环顾 · 左键 / E 鸣唱声波共鸣 · F 隐藏提示截图',
    legendTitle: '操作速览',
    legendGlanceTop: 'WASD 移动 · Shift 疾行 · Space 跳跃',
    legendGlanceBot: '左键 / E 鸣唱共鸣 · F 纯净观景',
    pausedKicker: '林间小憩',
    pausedHeading: '已暂停探索',
    resume: '继续漫步',
    restart: '回到山脊起点',
    deadKicker: '静默',
    deadHeading: '微光消散',
    deadTime: '探索时长',
    deadObj: '共鸣次数',
    retry: '重新苏醒',
    completeKicker: '共鸣回响',
    completeHeading: '山谷漫步完成',
    ratingLabel: '共鸣',
    defaultRating: '澄明',
    statTime: '时长',
    statAcc: '共鸣',
    statKills: '回响',
    statRetries: '重置',
    redeploy: '再次漫步',
    tabSettings: '画质与语言',
    tabControls: '操作说明',
    close: '关闭',
    langLabel: '界面语言',
    langAuto: '自动检测',
    langZh: '简体中文',
    langEn: 'English',
    qualityLabel: '画质档位',
    qualityNames: { low: '低', medium: '中', high: '高', ultra: '极致' },
    sensLabel: '鼠标灵敏度',
    invertLabel: '反转 Y 轴',
    off: '关',
    on: '开',
    volLabel: '音量',
    fovLabel: '视野角度 (FOV)',
    displayLabel: '显示模式',
    enterFullscreen: '全屏显示',
    kbHeading: '键鼠控制',
    legendKeys: [
      ['WASD', '在山谷与溪畔自由漫步'],
      ['Shift', '轻快穿林'],
      ['Space', '跳跃 / 踩踏脚石过溪'],
      ['左键 / E', '发出发光声波共鸣涟漪'],
      ['F', '隐藏/显示顶部极简提示'],
      ['Esc', '暂停与画质/语言切换'],
    ],
    locTitle: 'LUMENWOOD · 萤林',
    locSub: '北欧荧光折纸山谷',
  },
  hud: {
    hint: '左键 / E：鸣唱共鸣波  ·  WASD：漫步  ·  F：纯净观景  ·  Esc：菜单',
    singPrompt: '声波共鸣扩散中',
    treeLabel: '巨型灵树圣坛',
  },
};

export function getFeDict(locale: LocaleId): FeLocaleDict {
  return locale === 'zh-CN' ? ZH : EN;
}
