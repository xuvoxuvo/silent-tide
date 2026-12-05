/**
 * Scoped MenuContentConfig for 《The Fish · 黄金之钟》.
 * Reuses the clean settings/controls panel markup while injecting The Fish poetic copy & keybinds.
 */

import { PLAYER_DIMS } from '../../../engine/core/config.js';
import type { LocaleId, MenuContentConfig, UserSettings } from '../../../engine/core/types.js';
import { getFeDict } from '../../fe/config/i18n.js';
import { getFishDict } from './i18n.js';

const FISH_SETTINGS_KEY = 'thefish.settings.v1';

const FISH_DEFAULT_SETTINGS: UserSettings = {
  quality: 'auto',
  sens: 1,
  invertY: false,
  volume: 0.75,
  fov: PLAYER_DIMS.fov,
  lang: 'auto',
};

const FISH_QUALITY_CHOICES: ReadonlyArray<Exclude<UserSettings['quality'], 'auto'>> = [
  'low',
  'medium',
  'high',
  'ultra',
];

function buildFishKeyboardLegend(locale: LocaleId = 'en'): string {
  const keys = getFishDict(locale).menu.legendKeys;
  return `<dl class="keys">\n${keys.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('\n')}\n</dl>`;
}

function buildFishMenuMarkup(locale: LocaleId = 'en'): string {
  const base = getFeDict(locale).menu;
  const fm = getFishDict(locale).menu;
  const legendHtml = buildFishKeyboardLegend(locale);
  return `
<div class="m-veil"></div>
<div class="m-bars"><i></i><i></i></div>

<section class="m-screen m-title" data-s="title" aria-label="${fm.titleWord}">
  <div class="m-title-main">
    <div class="m-eyebrow"><span class="m-tag">${fm.eyebrowTag}</span><span>${fm.eyebrowUnit}</span><span class="m-dim">${fm.eyebrowSub}</span></div>
    <h1 class="m-word">${fm.titleWord}</h1>
    <p class="m-premise">${fm.premise}</p>
    <div class="m-actions">
      <button class="btn primary" data-act="deploy">${fm.deploy}</button>
      <button class="btn" data-act="settings">${base.settings}</button>
      <button class="btn m-only-narrow" data-act="controls">${base.controls}</button>
    </div>
    <p class="m-note">${fm.titleNote}</p>
  </div>
  <aside class="m-legend" aria-label="${base.legendTitle}">
    <div>${fm.legendGlanceTop}</div>
    <div>${fm.legendGlanceBot}</div>
  </aside>
</section>

<section class="m-screen m-card" data-s="paused" aria-label="${base.pausedHeading}">
  <div class="m-k">${base.pausedKicker}</div>
  <h2 class="m-h">${base.pausedHeading}</h2>
  <p class="m-line" data-f="lookmode"></p>
  <div class="m-actions col">
    <button class="btn primary" data-act="resume">${base.resume}</button>
    <button class="btn" data-act="settings">${base.settings}</button>
    <button class="btn" data-act="controls">${base.controls}</button>
    <button class="btn" data-act="restart">${base.restart}</button>
  </div>
</section>

<section class="m-screen m-card m-dead" data-s="dead" aria-label="${base.deadHeading}">
  <div class="m-k">${base.deadKicker}</div>
  <h2 class="m-h">${base.deadHeading}</h2>
  <dl class="m-stats"><div><dt>${base.deadTime}</dt><dd data-f="dead-time">00:00</dd></div><div><dt>${base.deadObj}</dt><dd data-f="dead-relays">0</dd></div></dl>
  <div class="m-actions col"><button class="btn primary" data-act="retry">${base.retry}</button></div>
</section>

<section class="m-screen m-card m-debrief" data-s="complete" aria-label="${base.completeHeading}">
  <div class="m-k">${base.completeKicker}</div>
  <h2 class="m-h">${base.completeHeading}</h2>
  <div class="m-rating"><span>${base.ratingLabel}</span><b data-f="rating">${base.defaultRating}</b></div>
  <dl class="m-stats">
    <div><dt>${base.statTime}</dt><dd data-f="time">00:00</dd></div>
    <div><dt>${base.statAcc}</dt><dd data-f="acc">0%</dd></div>
    <div><dt>${base.statKills}</dt><dd data-f="kills">0</dd></div>
    <div><dt>${base.statRetries}</dt><dd data-f="retries">0</dd></div>
  </dl>
  <div class="m-actions col"><button class="btn primary" data-act="redeploy">${base.redeploy}</button></div>
</section>

<div class="panel" role="dialog" aria-modal="true" aria-label="${base.tabSettings}" tabindex="-1" hidden>
  <header class="panel-h">
    <div class="tabs" role="tablist">
      <button class="tab" role="tab" data-tab="settings" aria-selected="true">${base.tabSettings}</button>
      <button class="tab" role="tab" data-tab="controls" aria-selected="false">${base.tabControls}</button>
    </div>
    <button class="btn small" data-act="close-panel">${base.close}</button>
  </header>
  <div class="panel-b" data-pane="settings">
    <div class="row" data-row="lang"><label id="l-lang">${base.langLabel}</label>
      <div class="seg" role="group" aria-labelledby="l-lang">
        <button data-lang="auto" aria-pressed="false">${base.langAuto}</button>
        <button data-lang="zh-CN" aria-pressed="false">${base.langZh}</button>
        <button data-lang="en" aria-pressed="false">${base.langEn}</button>
      </div></div>
    <div class="row"><label id="l-q">${base.qualityLabel}</label>
      <div class="seg" role="group" aria-labelledby="l-q">${FISH_QUALITY_CHOICES.map((q) => `<button data-q="${q}" aria-pressed="false">${base.qualityNames[q]}</button>`).join('')}</div></div>
    <div class="row"><label for="s-sens">${base.sensLabel}</label><div class="slider"><input id="s-sens" type="range" min="0.2" max="3" step="0.05"><output data-o="sens"></output></div></div>
    <div class="row"><label id="l-inv">${base.invertLabel}</label><button class="toggle" data-act="invert" aria-labelledby="l-inv" aria-pressed="false"><i></i><span>${base.off}</span></button></div>
    <div class="row"><label for="s-vol">${base.volLabel}</label><div class="slider"><input id="s-vol" type="range" min="0" max="100" step="1"><output data-o="vol"></output></div></div>
    <div class="row"><label for="s-fov">${base.fovLabel}</label><div class="slider"><input id="s-fov" type="range" min="60" max="95" step="1"><output data-o="fov"></output></div></div>
    <div class="row" data-row="fs"><label id="l-fs">${base.displayLabel}</label><button class="btn small" data-act="fullscreen" aria-labelledby="l-fs fs-t"><span id="fs-t">${base.enterFullscreen}</span></button></div>
    <p class="panel-note" data-f="qnote"></p>
  </div>
  <div class="panel-b" data-pane="controls" hidden>
    <h3>${base.kbHeading}</h3>${legendHtml}
  </div>
</div>

<div class="loc-card" aria-hidden="true"><i></i><b>${fm.locTitle}</b><span>${fm.locSub}</span></div>
  `;
}

export const FISH_MENU_CONTENT: MenuContentConfig = {
  settingsStorageKey: FISH_SETTINGS_KEY,
  defaultSettings: FISH_DEFAULT_SETTINGS,
  qualityChoices: FISH_QUALITY_CHOICES,
  keyboardLegendHtml: buildFishKeyboardLegend('en'),
  buildMenuMarkup: buildFishMenuMarkup,
};
