/**
 * Engine internationalization service with automatic browser locale detection, URL `?lang=` override,
 * `localStorage` persistence, live runtime switching (`i18n:change`), and Saltline test-baseline safety.
 * 通用引擎多语言服务：自动识别浏览器语言环境、支持 URL `?lang=` 覆盖、运行时切换与 Saltline 像素基线保护。
 */

import type { GameContext } from './types.js';

export type LocaleId = 'zh-CN' | 'en';
export type LangSetting = 'auto' | LocaleId;

export interface I18nService {
  readonly locale: LocaleId;
  readonly setting: LangSetting;
  setSetting(next: LangSetting): void;
  t(key: string, vars?: Record<string, string | number>): string;
}

const ENGINE_DICT: Record<LocaleId, Record<string, string>> = {
  en: {
    'boot.waking': 'Waking the renderer',
    'boot.materials': 'Mixing paint, rust and rain',
    'boot.level': 'Loading world geometry',
    'boot.backdrop': 'Building horizon',
    'boot.ground': 'Preparing ground surface',
    'boot.fx': 'Initializing effects',
    'boot.weapon': 'Calibrating weapons',
    'boot.enemies': 'Waking hostiles',
    'boot.ready': 'Ready',
    'boot.failed': '{name} could not start: {err}',

    'hud.objective': 'Objective',
    'hud.relays': 'Relays',
    'hud.vitals': 'Vitals',
    'hud.control': 'Control',
    'hud.weakPoint': 'Weak point',
    'hud.destroyed': '<b>{name}</b> destroyed',
    'hud.reloading': 'Reloading',
    'hud.reload': 'Reload',
    'hud.reloadKey': 'R \u2014 Reload',
    'hud.empty': 'Empty',
    'hud.lowAmmo': 'Low ammo',
    'hud.enemy.buoy_eye': 'BUOY-EYE',
    'hud.enemy.seam_welder': 'SEAM-WELDER',
    'hud.enemy.bulkhead_09': 'BULKHEAD-09',
    'hud.enemy.drill_hound': 'DRILL HOUND',
    'hud.enemy.saw_gull': 'SAW GULL',
    'hud.enemy.hound': 'HOUND',
    'hud.enemy.gull': 'GULL',
    'hud.enemy.machine': 'MACHINE',

    'menu.on': 'On',
    'menu.off': 'Off',
    'menu.enterFullscreen': 'Enter fullscreen',
    'menu.exitFullscreen': 'Exit fullscreen',
    'menu.fullscreenUnavailable': 'Fullscreen is not available here',
    'menu.qnoteAuto': 'Quality was picked for this device ({q}). Lower it if the frame rate struggles.',
    'menu.qnoteManual': 'Quality changes apply at once; shadows and reflections may take a moment to rebuild.',
    'quality.low': 'low',
    'quality.medium': 'medium',
    'quality.high': 'high',
    'quality.ultra': 'ultra',
    'quality.test': 'test',
    'quality.default': 'default',

    'lang.label': 'Language',
    'lang.auto': 'Auto',
    'lang.zh': '中文',
    'lang.en': 'EN',
  },
  'zh-CN': {
    'boot.waking': '正在唤醒渲染管线',
    'boot.materials': '正在烘焙工业金属、锈蚀与潮湿表面',
    'boot.level': '正在构建关卡地形',
    'boot.backdrop': '正在升起远景结构',
    'boot.ground': '正在铺设地面反射层',
    'boot.fx': '正在初始化粒子与破坏特效池',
    'boot.weapon': '正在校准武器系统',
    'boot.enemies': '正在唤醒巡逻单位',
    'boot.ready': '就绪',
    'boot.failed': '{name} 启动失败：{err}',

    'hud.objective': '当前目标',
    'hud.relays': '中继站',
    'hud.vitals': '生命状态',
    'hud.control': '指挥频道',
    'hud.weakPoint': '弱点命中',
    'hud.destroyed': '已摧毁 <b>{name}</b>',
    'hud.reloading': '换弹中',
    'hud.reload': '换弹',
    'hud.reloadKey': '按 R 换弹',
    'hud.empty': '弹匣已空',
    'hud.lowAmmo': '弹药偏低',
    'hud.enemy.buoy_eye': '浮标探漏器',
    'hud.enemy.seam_welder': '封缝焊工犬',
    'hud.enemy.bulkhead_09': '零号封闸机',
    'hud.enemy.drill_hound': '晶蚀钻地兽',
    'hud.enemy.saw_gull': '晶蚀勘探蜂',
    'hud.enemy.hound': '猎犬机甲',
    'hud.enemy.gull': '巡逻无人机',
    'hud.enemy.machine': '机械单位',

    'menu.on': '开启',
    'menu.off': '关闭',
    'menu.enterFullscreen': '进入全屏',
    'menu.exitFullscreen': '退出全屏',
    'menu.fullscreenUnavailable': '当前环境不支持全屏',
    'menu.qnoteAuto': '已根据当前设备自动选择画质（{q}）；如帧率吃紧可适当下调。',
    'menu.qnoteManual': '画质修改将立即生效；阴影与平面反射重建可能需要片刻。',
    'quality.low': '低',
    'quality.medium': '中',
    'quality.high': '高',
    'quality.ultra': '极高',
    'quality.test': '测试',
    'quality.default': '默认',

    'lang.label': '语言 / Language',
    'lang.auto': '自动',
    'lang.zh': '中文',
    'lang.en': 'EN',
  },
};

export function normalizeLocale(raw?: string | null): LocaleId | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (/^zh/i.test(s)) return 'zh-CN';
  if (/^en/i.test(s)) return 'en';
  return null;
}

export function detectBrowserLocale(): LocaleId {
  try {
    const langs = Array.isArray(navigator.languages) && navigator.languages.length ? navigator.languages : [navigator.language];
    for (const l of langs) {
      const hit = normalizeLocale(l);
      if (hit) return hit;
    }
  } catch {
    // Ignore restricted navigator environments
  }
  return 'en';
}

export function formatTemplate(tpl: string, vars?: Record<string, string | number>): string {
  if (!vars) return tpl;
  return tpl.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

export function createI18n(
  ctx: GameContext,
  opts: { gameId: string; storageKey: string },
): I18nService {
  const urlLocale = normalizeLocale(ctx.params?.lang);
  const isSaltlineBaselineRun =
    opts.gameId === 'saltline' && !ctx.params?.lang && (Boolean(ctx.params?.shot) || ctx.params?.q === 'test');

  let setting: LangSetting = 'auto';
  if (!isSaltlineBaselineRun && !urlLocale) {
    try {
      const saved = localStorage.getItem(opts.storageKey);
      if (saved === 'auto' || saved === 'zh-CN' || saved === 'en') {
        setting = saved;
      }
    } catch {
      // Ignore storage read errors
    }
  }

  let resolved: LocaleId = isSaltlineBaselineRun
    ? 'en'
    : urlLocale || (setting === 'auto' ? detectBrowserLocale() : setting);

  if (typeof document !== 'undefined') {
    document.documentElement.lang = resolved;
  }

  return {
    get locale(): LocaleId {
      return resolved;
    },
    get setting(): LangSetting {
      return setting;
    },
    setSetting(next: LangSetting): void {
      if (next !== 'auto' && next !== 'zh-CN' && next !== 'en') return;
      setting = next;
      const nextLocale: LocaleId = next === 'auto' ? detectBrowserLocale() : next;
      const changed = nextLocale !== resolved;
      resolved = nextLocale;
      try {
        localStorage.setItem(opts.storageKey, setting);
      } catch {
        // Ignore storage write errors
      }
      if (typeof document !== 'undefined') {
        document.documentElement.lang = resolved;
      }
      if (changed || setting === next) {
        ctx.events.emit('i18n:change', { locale: resolved, setting });
      }
    },
    t(key: string, vars?: Record<string, string | number>): string {
      const dict = ENGINE_DICT[resolved] || ENGINE_DICT.en;
      const raw = dict[key] ?? ENGINE_DICT.en[key] ?? key;
      return formatTemplate(raw, vars);
    },
  };
}
