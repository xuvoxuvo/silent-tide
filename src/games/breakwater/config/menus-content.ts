/**
 * Breakwater-09 bilingual menu screens, live language selector, & settings persistence schema.
 * 断潮 09 双语菜单、设置抽屉与本地存储配置。
 */

import { PLAYER_DIMS } from '../../../engine/core/config.js';
import type { LocaleId, MenuContentConfig, UserSettings } from '../../../engine/core/types.js';
import { getBwDict } from './i18n.js';

export const BW_SETTINGS_KEY = 'breakwater09.settings.v1';

export const BW_DEFAULT_SETTINGS: UserSettings = {
  quality: 'auto',
  sens: 1,
  invertY: false,
  volume: 0.8,
  fov: PLAYER_DIMS.fov,
  lang: 'auto',
};

export const BW_QUALITY_CHOICES: ReadonlyArray<Exclude<UserSettings['quality'], 'auto'>> = [
  'low',
  'medium',
  'high',
  'ultra',
];

export function buildBwKeyboardLegend(locale: LocaleId = 'en'): string {
  const m = getBwDict(locale).menu;
  return `<dl class="keys">\n${m.legendKeys.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('\n')}\n</dl>`;
}

export function buildBwMenuMarkup(locale: LocaleId = 'en'): string {
  const m = getBwDict(locale).menu;
  const legendHtml = buildBwKeyboardLegend(locale);
  return `
<div class="m-veil"></div>
<div class="m-bars"><i></i><i></i></div>

<section class="m-screen m-title" data-s="title" aria-label="${m.titleWord}">
  <div class="m-title-main">
    <div class="m-eyebrow"><span class="m-tag">${m.eyebrowTag}</span><span>${m.eyebrowUnit}</span><span class="m-dim">${m.eyebrowSub}</span></div>
    <h1 class="m-word">${m.titleWord}</h1>
    <p class="m-premise">${m.premise}</p>
    <div class="m-actions">
      <button class="btn primary" data-act="deploy">${m.deploy}</button>
      <button class="btn" data-act="settings">${m.settings}</button>
      <button class="btn m-only-narrow" data-act="controls">${m.controls}</button>
    </div>
    <p class="m-note">${m.titleNote}</p>
  </div>
  <aside class="m-legend" aria-label="${m.legendTitle}">
    <div>${m.legendGlanceTop}</div>
    <div>${m.legendGlanceBot}</div>
  </aside>
</section>

<section class="m-screen m-card" data-s="paused" aria-label="${m.pausedHeading}">
  <div class="m-k">${m.pausedKicker}</div>
  <h2 class="m-h">${m.pausedHeading}</h2>
  <p class="m-line" data-f="lookmode"></p>
  <div class="m-actions col">
    <button class="btn primary" data-act="resume">${m.resume}</button>
    <button class="btn" data-act="settings">${m.settings}</button>
    <button class="btn" data-act="controls">${m.controls}</button>
    <button class="btn" data-act="restart">${m.restart}</button>
  </div>
</section>

<section class="m-screen m-card m-dead" data-s="dead" aria-label="${m.deadHeading}">
  <div class="m-k">${m.deadKicker}</div>
  <h2 class="m-h">${m.deadHeading}</h2>
  <dl class="m-stats"><div><dt>${m.deadTime}</dt><dd data-f="dead-time">00:00</dd></div><div><dt>${m.deadObj}</dt><dd data-f="dead-relays">0</dd></div></dl>
  <div class="m-actions col"><button class="btn primary" data-act="retry">${m.retry}</button></div>
</section>

<section class="m-screen m-card m-debrief" data-s="complete" aria-label="${m.completeHeading}">
  <div class="m-k">${m.completeKicker}</div>
  <h2 class="m-h">${m.completeHeading}</h2>
  <div class="m-rating"><span>${m.ratingLabel}</span><b data-f="rating">${m.defaultRating}</b></div>
  <dl class="m-stats">
    <div><dt>${m.statTime}</dt><dd data-f="time">00:00</dd></div>
    <div><dt>${m.statAcc}</dt><dd data-f="acc">0%</dd></div>
    <div><dt>${m.statKills}</dt><dd data-f="kills">0</dd></div>
    <div><dt>${m.statRetries}</dt><dd data-f="retries">0</dd></div>
  </dl>
  <div class="m-actions col"><button class="btn primary" data-act="redeploy">${m.redeploy}</button></div>
</section>

<div class="panel" role="dialog" aria-modal="true" aria-label="${m.tabSettings}" tabindex="-1" hidden>
  <header class="panel-h">
    <div class="tabs" role="tablist">
      <button class="tab" role="tab" data-tab="settings" aria-selected="true">${m.tabSettings}</button>
      <button class="tab" role="tab" data-tab="controls" aria-selected="false">${m.tabControls}</button>
    </div>
    <button class="btn small" data-act="close-panel">${m.close}</button>
  </header>
  <div class="panel-b" data-pane="settings">
    <div class="row" data-row="lang"><label id="l-lang">${m.langLabel}</label>
      <div class="seg" role="group" aria-labelledby="l-lang">
        <button data-lang="auto" aria-pressed="false">${m.langAuto}</button>
        <button data-lang="zh-CN" aria-pressed="false">${m.langZh}</button>
        <button data-lang="en" aria-pressed="false">${m.langEn}</button>
      </div></div>
    <div class="row"><label id="l-q">${m.qualityLabel}</label>
      <div class="seg" role="group" aria-labelledby="l-q">${BW_QUALITY_CHOICES.map((q) => `<button data-q="${q}" aria-pressed="false">${m.qualityNames[q]}</button>`).join('')}</div></div>
    <div class="row"><label for="s-sens">${m.sensLabel}</label><div class="slider"><input id="s-sens" type="range" min="0.2" max="3" step="0.05"><output data-o="sens"></output></div></div>
    <div class="row"><label id="l-inv">${m.invertLabel}</label><button class="toggle" data-act="invert" aria-labelledby="l-inv" aria-pressed="false"><i></i><span>${m.off}</span></button></div>
    <div class="row"><label for="s-vol">${m.volLabel}</label><div class="slider"><input id="s-vol" type="range" min="0" max="100" step="1"><output data-o="vol"></output></div></div>
    <div class="row"><label for="s-fov">${m.fovLabel}</label><div class="slider"><input id="s-fov" type="range" min="60" max="95" step="1"><output data-o="fov"></output></div></div>
    <div class="row" data-row="fs"><label id="l-fs">${m.displayLabel}</label><button class="btn small" data-act="fullscreen" aria-labelledby="l-fs fs-t"><span id="fs-t">${m.enterFullscreen}</span></button></div>
    <p class="panel-note" data-f="qnote"></p>
  </div>
  <div class="panel-b" data-pane="controls" hidden>
    <h3>${m.kbHeading}</h3>${legendHtml}
  </div>
</div>

<div class="loc-card" aria-hidden="true"><i></i><b>${m.locTitle}</b><span>${m.locSub}</span></div>
  `;
}

export const BW_MENU_CONTENT: MenuContentConfig = {
  settingsStorageKey: BW_SETTINGS_KEY,
  defaultSettings: BW_DEFAULT_SETTINGS,
  qualityChoices: BW_QUALITY_CHOICES,
  keyboardLegendHtml: buildBwKeyboardLegend('en'),
  buildMenuMarkup: buildBwMenuMarkup,
};
