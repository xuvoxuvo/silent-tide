/**
 * Title/pause/dead/debrief screens, settings/controls drawer, live i18n switching, and localStorage persistence.
 * 菜单系统（标题/暂停/死亡/结算界面、运行时多语言切换与本地设置持久化）。
 */

import { QUALITY_PRESETS } from '../core/config.js';
import type {
  GameContext,
  LangSetting,
  MenuCallbacks,
  MenuContentConfig,
  MenusModule,
  QualityName,
  UserSettings,
} from '../core/types.js';

function loadSettings(content: MenuContentConfig): UserSettings {
  const settings: UserSettings = { ...content.defaultSettings };
  try {
    const raw = JSON.parse(localStorage.getItem(content.settingsStorageKey) || 'null');
    if (raw && typeof raw === 'object') {
      if (raw.quality === 'auto' || content.qualityChoices.includes(raw.quality)) settings.quality = raw.quality;
      if (Number.isFinite(raw.sens)) settings.sens = Math.min(3, Math.max(0.2, raw.sens));
      settings.invertY = !!raw.invertY;
      if (Number.isFinite(raw.volume)) settings.volume = Math.min(1, Math.max(0, raw.volume));
      if (Number.isFinite(raw.fov)) settings.fov = Math.min(95, Math.max(60, raw.fov));
      if (raw.lang === 'auto' || raw.lang === 'zh-CN' || raw.lang === 'en') settings.lang = raw.lang;
    }
  } catch {
    // Ignore storage read errors
  }
  return settings;
}

function saveSettings(storageKey: string, settings: UserSettings): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function createMenus(ctx: GameContext, callbacks: MenuCallbacks, content: MenuContentConfig): MenusModule {
  const uiRoot = document.getElementById('ui') as HTMLElement;
  const settings = loadSettings(content);
  if (!ctx.params?.lang && settings.lang && settings.lang !== ctx.i18n.setting) {
    ctx.i18n.setSetting(settings.lang);
  }
  if (!settings.lang) settings.lang = ctx.i18n.setting;

  const root = document.createElement('div');
  root.className = 'menu';
  root.dataset.screen = 'none';
  uiRoot.appendChild(root);

  const q = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector(sel) as T;
  const qAll = <T extends HTMLElement = HTMLElement>(sel: string) => [...root.querySelectorAll(sel)] as T[];

  let panelEl!: HTMLElement;
  let locCardEl!: HTMLElement;
  let sensSlider!: HTMLInputElement;
  let volSlider!: HTMLInputElement;
  let fovSlider!: HTMLInputElement;
  let fsRow!: HTMLElement;
  let fsLabel!: HTMLElement;

  let currentScreen = 'none';
  let prevFocusEl: HTMLElement | null = null;
  let cachedLookMode = '';
  let cachedDead: { time: number; relays: number; total: number } | null = null;
  let cachedDebrief: { time: number; accuracy: number | null; kills: number; retries: number; rating: string } | null = null;

  const field = (name: string) => q(`[data-f="${name}"]`);

  const fmtTime = (secs: number): string => {
    const total = Math.max(0, Math.floor(secs));
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  };

  function applySettings(changedKey?: string): void {
    if (!changedKey || changedKey === 'sens') ctx.input.sensitivity = settings.sens;
    if (!changedKey || changedKey === 'invertY') ctx.input.invertY = settings.invertY;
    if (!changedKey || changedKey === 'volume') {
      try {
        if (ctx.audio && ctx.audio.setVolume) ctx.audio.setVolume(settings.volume);
      } catch (err) {
        console.error(err);
      }
    }
    if ((!changedKey || changedKey === 'fov') && ctx.player && ctx.player.setFov) {
      ctx.player.setFov(settings.fov);
    }
    if (
      changedKey === 'quality' ||
      (!changedKey &&
        settings.quality !== 'auto' &&
        !ctx.params.shot &&
        !ctx.params.q &&
        settings.quality !== (ctx.quality && ctx.quality.name))
    ) {
      const preset = QUALITY_PRESETS[settings.quality as QualityName];
      if (preset) {
        try {
          if (ctx.render && ctx.render.setQuality) ctx.render.setQuality({ ...preset });
          else ctx.quality = { ...preset };
        } catch (err) {
          console.error('[game] setQuality failed', err);
        }
      }
    }
  }

  const getFullscreenEl = (): Element | null =>
    document.fullscreenElement || (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement || null;
  const appEl = (document.getElementById('app') || document.documentElement) as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  const docAny = document as unknown as {
    webkitFullscreenEnabled?: boolean;
    webkitExitFullscreen?: () => Promise<void> | void;
  };
  const fullscreenSupported =
    !!appEl &&
    (typeof appEl.requestFullscreen === 'function' || typeof appEl.webkitRequestFullscreen === 'function') &&
    document.fullscreenEnabled !== false &&
    docAny.webkitFullscreenEnabled !== false;

  function onFullscreenDenied(): void {
    if (fsLabel) fsLabel.textContent = ctx.i18n.t('menu.fullscreenUnavailable');
  }

  function toggleFullscreen(): void {
    try {
      if (getFullscreenEl()) {
        (document.exitFullscreen || docAny.webkitExitFullscreen)!.call(document);
        return;
      }
      const res = (appEl.requestFullscreen || appEl.webkitRequestFullscreen)!.call(appEl) as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') res.catch(onFullscreenDenied);
    } catch {
      onFullscreenDenied();
    }
  }

  const updateFullscreenLabel = (): void => {
    if (fsLabel) fsLabel.textContent = ctx.i18n.t(getFullscreenEl() ? 'menu.exitFullscreen' : 'menu.enterFullscreen');
  };
  document.addEventListener('fullscreenchange', updateFullscreenLabel);
  document.addEventListener('webkitfullscreenchange', updateFullscreenLabel);

  function refreshControlsUI(): void {
    const activeQuality = settings.quality === 'auto' ? ctx.quality && ctx.quality.name : settings.quality;
    for (const btn of qAll('.seg button[data-q]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.q === activeQuality));
    }
    const activeLang = ctx.i18n.setting;
    for (const btn of qAll('.seg button[data-lang]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === activeLang));
    }
    sensSlider.value = String(settings.sens);
    volSlider.value = String(Math.round(settings.volume * 100));
    fovSlider.value = String(settings.fov);
    q('[data-o="sens"]').textContent = settings.sens.toFixed(2) + '\xD7';
    q('[data-o="vol"]').textContent = Math.round(settings.volume * 100) + '%';
    q('[data-o="fov"]').textContent = Math.round(settings.fov) + '\xB0';

    const invBtn = q('[data-act="invert"]');
    invBtn.setAttribute('aria-pressed', String(settings.invertY));
    (invBtn.querySelector('span') as HTMLElement).textContent = ctx.i18n.t(settings.invertY ? 'menu.on' : 'menu.off');

    const localizedQ = ctx.i18n.t(`quality.${activeQuality || 'default'}`);
    field('qnote').textContent =
      settings.quality === 'auto'
        ? ctx.i18n.t('menu.qnoteAuto', { q: localizedQ })
        : ctx.i18n.t('menu.qnoteManual');
    updateFullscreenLabel();
  }

  function applyCachedFields(): void {
    const lm = field('lookmode');
    if (lm) lm.textContent = cachedLookMode;
    if (cachedDead) {
      field('dead-time').textContent = fmtTime(cachedDead.time);
      field('dead-relays').textContent = `${cachedDead.relays}/${cachedDead.total}`;
    }
    if (cachedDebrief) {
      field('time').textContent = fmtTime(cachedDebrief.time);
      field('acc').textContent = cachedDebrief.accuracy == null ? '\u2014' : Math.round(cachedDebrief.accuracy * 100) + '%';
      field('kills').textContent = String(cachedDebrief.kills);
      field('retries').textContent = String(cachedDebrief.retries);
      field('rating').textContent = cachedDebrief.rating;
    }
  }

  function selectTab(tab: string): void {
    for (const el of qAll('.tab')) el.setAttribute('aria-selected', String(el.dataset.tab === tab));
    for (const el of qAll('.panel-b')) el.hidden = el.dataset.pane !== tab;
  }

  function focusPrimary(): void {
    const primary = root.querySelector(`.m-screen[data-s="${currentScreen}"] .btn.primary`) as HTMLElement | null;
    if (primary) {
      try {
        primary.focus({ preventScroll: true });
      } catch {
        // Ignore focus error
      }
    }
  }

  function openPanel(tab?: string): void {
    prevFocusEl = document.activeElement as HTMLElement | null;
    panelEl.hidden = false;
    root.classList.add('panel-open');
    selectTab(tab || 'settings');
    try {
      panelEl.focus({ preventScroll: true });
    } catch {
      // Ignore focus error
    }
  }

  function closePanel(): boolean {
    if (panelEl.hidden) return false;
    panelEl.hidden = true;
    root.classList.remove('panel-open');
    if (prevFocusEl && prevFocusEl.focus && root.contains(prevFocusEl)) prevFocusEl.focus();
    else focusPrimary();
    return true;
  }

  function mountMarkup(keepPanelTab?: string): void {
    const locOn = locCardEl?.classList.contains('on');
    root.innerHTML = content.buildMenuMarkup(ctx.i18n.locale);
    panelEl = q('.panel');
    locCardEl = q('.loc-card');
    if (locOn && locCardEl) locCardEl.classList.add('on');
    sensSlider = q<HTMLInputElement>('#s-sens');
    volSlider = q<HTMLInputElement>('#s-vol');
    fovSlider = q<HTMLInputElement>('#s-fov');
    fsRow = q('[data-row="fs"]');
    fsLabel = q('#fs-t');
    if (!fullscreenSupported && fsRow) fsRow.hidden = true;

    sensSlider.addEventListener('input', () => {
      settings.sens = +sensSlider.value;
      applySettings('sens');
      refreshControlsUI();
      saveSettings(content.settingsStorageKey, settings);
    });
    volSlider.addEventListener('input', () => {
      settings.volume = +volSlider.value / 100;
      applySettings('volume');
      refreshControlsUI();
      saveSettings(content.settingsStorageKey, settings);
    });
    fovSlider.addEventListener('input', () => {
      settings.fov = +fovSlider.value;
      applySettings('fov');
      refreshControlsUI();
      saveSettings(content.settingsStorageKey, settings);
    });

    applyCachedFields();
    refreshControlsUI();
    if (keepPanelTab) {
      panelEl.hidden = false;
      root.classList.add('panel-open');
      selectTab(keepPanelTab);
    }
  }

  root.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest('button');
    if (!btn || !root.contains(btn)) return;
    ctx.events.emit('ui:click', {});

    if (btn.dataset.q) {
      settings.quality = btn.dataset.q as UserSettings['quality'];
      applySettings('quality');
      refreshControlsUI();
      saveSettings(content.settingsStorageKey, settings);
      return;
    }
    if (btn.dataset.lang) {
      const nextLang = btn.dataset.lang as LangSetting;
      settings.lang = nextLang;
      ctx.i18n.setSetting(nextLang);
      saveSettings(content.settingsStorageKey, settings);
      mountMarkup(panelEl.hidden ? undefined : 'settings');
      return;
    }
    if (btn.dataset.tab) {
      selectTab(btn.dataset.tab);
      return;
    }

    const act = btn.dataset.act;
    if (act === 'settings') openPanel('settings');
    else if (act === 'controls') openPanel('controls');
    else if (act === 'close-panel') closePanel();
    else if (act === 'invert') {
      settings.invertY = !settings.invertY;
      applySettings('invertY');
      refreshControlsUI();
      saveSettings(content.settingsStorageKey, settings);
    } else if (act === 'fullscreen') toggleFullscreen();
    else if (act && callbacks[act]) callbacks[act]!(ev);
  });

  root.addEventListener('mouseover', (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest('button');
    if (btn && ev.relatedTarget && !btn.contains(ev.relatedTarget as Node)) {
      ctx.events.emit('ui:hover', {});
    }
  });

  root.addEventListener('keydown', (ev) => {
    if (ev.code === 'Escape' && !panelEl.hidden) {
      closePanel();
      ev.stopPropagation();
      ev.preventDefault();
      return;
    }
    if (ev.code === 'Tab' && !panelEl.hidden) {
      const focusable = qAll('.panel button, .panel input').filter((el) => el.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (ev.shiftKey && document.activeElement === first) {
        last.focus();
        ev.preventDefault();
      } else if (!ev.shiftKey && document.activeElement === last) {
        first.focus();
        ev.preventDefault();
      }
    }
  });

  const api: MenusModule = {
    root,
    settings,
    fmtTime,
    get screen() {
      return currentScreen;
    },
    get panelOpen() {
      return !panelEl.hidden;
    },
    closePanel,
    show(screen: string): void {
      if (screen === currentScreen) return;
      currentScreen = screen;
      root.dataset.screen = screen;
      closePanel();
      root.classList.toggle('open', screen !== 'none');
      if (screen !== 'none') {
        refreshControlsUI();
        setTimeout(focusPrimary, 30);
      } else if (document.activeElement && root.contains(document.activeElement)) {
        (document.activeElement as HTMLElement).blur();
      }
    },
    locationCard(on: boolean): void {
      locCardEl.classList.toggle('on', !!on);
    },
    setLookMode(text: string): void {
      cachedLookMode = text || '';
      field('lookmode').textContent = cachedLookMode;
    },
    setDead(info): void {
      cachedDead = { ...info };
      field('dead-time').textContent = fmtTime(info.time);
      field('dead-relays').textContent = `${info.relays}/${info.total}`;
    },
    setDebrief(info): void {
      cachedDebrief = { ...info };
      field('time').textContent = fmtTime(info.time);
      field('acc').textContent = info.accuracy == null ? '\u2014' : Math.round(info.accuracy * 100) + '%';
      field('kills').textContent = String(info.kills);
      field('retries').textContent = String(info.retries);
      field('rating').textContent = info.rating;
    },
    applySettings,
  };

  mountMarkup();
  return api;
}

export { createMenus as pM };
