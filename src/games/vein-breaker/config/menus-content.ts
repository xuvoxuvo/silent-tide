/**
 * Vein Breaker title/pause/dead/debrief menus & settings persistence schema.
 * Vein Breaker 菜单文案、本地设置默认值与屏幕 HTML 模板。
 */

import { PLAYER_DIMS } from '../../../engine/core/config.js';
import type { MenuContentConfig, UserSettings } from '../../../engine/core/types.js';

export const VB_SETTINGS_KEY = 'veinbreaker.settings.v1';

export const VB_DEFAULT_SETTINGS: UserSettings = {
  quality: 'auto',
  sens: 1,
  invertY: false,
  volume: 0.8,
  fov: PLAYER_DIMS.fov,
};

export const VB_QUALITY_CHOICES: ReadonlyArray<Exclude<UserSettings['quality'], 'auto'>> = [
  'low',
  'medium',
  'high',
  'ultra',
];

export const VB_KEYBOARD_LEGEND = `
  <dl class="keys">
<div><dt>Move</dt><dd><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dd></div>
<div><dt>Switch Weapon</dt><dd><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> or <kbd>Q</kbd></dd></div>
<div><dt>Fire / Carve</dt><dd>Left click</dd></div>
<div><dt>Vent Heat</dt><dd><kbd>R</kbd></dd></div>
<div><dt>Pod / Beacon</dt><dd>Press <kbd>E</kbd></dd></div>
<div><dt>Jump / Sprint</dt><dd><kbd>Space</kbd> / <kbd>Shift</kbd></dd></div>
<div><dt>Pause</dt><dd><kbd>Esc</kbd> or <kbd>P</kbd></dd></div>
  </dl>`;

export function buildVbMenuMarkup(): string {
  return `
<div class="m-veil"></div>
<div class="m-bars"><i></i><i></i></div>

<section class="m-screen m-title" data-s="title" aria-label="Vein Breaker">
  <div class="m-title-main">
    <div class="m-eyebrow"><span class="m-tag">S1</span><span>Breach Unit · Quarry Sector 07</span><span class="m-dim">Storm Apron &amp; Crystal Cavern</span></div>
    <h1 class="m-word">VEIN BREAKER</h1>
    <p class="m-premise">Blast straight through glowing cliff seams into flooded crystal caverns. Shatter ore veins to trigger relic chains before seismic threat or cavern O2 claims you.</p>
    <div class="m-actions">
      <button class="btn primary" data-act="deploy">Deploy</button>
      <button class="btn" data-act="settings">Settings</button>
      <button class="btn m-only-narrow" data-act="controls">Controls</button>
    </div>
    <p class="m-note">[1] Pulse Jackhammer &middot; [2] Seismic Cannon &middot; [3] Plasma Cutter &middot; [R] Vent Heat &middot; [E] Supply Pod &amp; Beacon</p>
  </div>
  <aside class="m-legend" aria-label="Controls at a glance">
    <div><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</span><span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> Weapons</span><span><kbd>LMB</kbd> Fire/Carve</span><span><kbd>R</kbd> Vent Heat</span><span><kbd>E</kbd> Interact</span></div>
    <div><span><kbd>Space</kbd> Jump</span><span><kbd>Shift</kbd> Sprint</span><span><kbd>C</kbd> Crouch</span><span><kbd>Esc</kbd> Pause</span></div>
  </aside>
</section>

<section class="m-screen m-card" data-s="paused" aria-label="Paused">
  <div class="m-k">Descent on hold</div>
  <h2 class="m-h">Paused</h2>
  <p class="m-line" data-f="lookmode"></p>
  <div class="m-actions col">
    <button class="btn primary" data-act="resume">Resume</button>
    <button class="btn" data-act="settings">Settings</button>
    <button class="btn" data-act="controls">Controls</button>
    <button class="btn" data-act="restart">Restart run</button>
  </div>
</section>

<section class="m-screen m-card m-dead" data-s="dead" aria-label="Signal lost">
  <div class="m-k">Breacher down</div>
  <h2 class="m-h">Cave-In / Hypoxia</h2>
  <dl class="m-stats"><div><dt>Time survived</dt><dd data-f="dead-time">00:00</dd></div><div><dt>Ore collected</dt><dd data-f="dead-relays">0</dd></div></dl>
  <div class="m-actions col"><button class="btn primary" data-act="retry">Retry</button></div>
</section>

<section class="m-screen m-card m-debrief" data-s="complete" aria-label="Extraction">
  <div class="m-k">Sector 07 &middot; Extracted</div>
  <h2 class="m-h">Vein Secured</h2>
  <div class="m-rating"><span>Rating</span><b data-f="rating">Rich Haul</b></div>
  <dl class="m-stats">
    <div><dt>Time</dt><dd data-f="time">00:00</dd></div>
    <div><dt>Accuracy</dt><dd data-f="acc">0%</dd></div>
    <div><dt>Machines broken</dt><dd data-f="kills">0</dd></div>
    <div><dt>Retries</dt><dd data-f="retries">0</dd></div>
  </dl>
  <div class="m-actions col"><button class="btn primary" data-act="redeploy">Next Dive</button></div>
</section>

<div class="panel" role="dialog" aria-modal="true" aria-label="Settings and controls" tabindex="-1" hidden>
  <header class="panel-h">
    <div class="tabs" role="tablist">
      <button class="tab" role="tab" data-tab="settings" aria-selected="true">Settings</button>
      <button class="tab" role="tab" data-tab="controls" aria-selected="false">Controls</button>
    </div>
    <button class="btn small" data-act="close-panel">Close</button>
  </header>
  <div class="panel-b" data-pane="settings">
    <div class="row"><label id="l-q">Graphics quality</label>
      <div class="seg" role="group" aria-labelledby="l-q">${VB_QUALITY_CHOICES.map((q) => `<button data-q="${q}" aria-pressed="false">${q}</button>`).join('')}</div></div>
    <div class="row"><label for="s-sens">Mouse sensitivity</label><div class="slider"><input id="s-sens" type="range" min="0.2" max="3" step="0.05"><output data-o="sens"></output></div></div>
    <div class="row"><label id="l-inv">Invert Y</label><button class="toggle" data-act="invert" aria-labelledby="l-inv" aria-pressed="false"><i></i><span>Off</span></button></div>
    <div class="row"><label for="s-vol">Master volume</label><div class="slider"><input id="s-vol" type="range" min="0" max="100" step="1"><output data-o="vol"></output></div></div>
    <div class="row"><label for="s-fov">Field of view</label><div class="slider"><input id="s-fov" type="range" min="60" max="95" step="1"><output data-o="fov"></output></div></div>
    <div class="row" data-row="fs"><label id="l-fs">Display</label><button class="btn small" data-act="fullscreen" aria-labelledby="l-fs fs-t"><span id="fs-t">Enter fullscreen</span></button></div>
    <p class="panel-note" data-f="qnote"></p>
  </div>
  <div class="panel-b" data-pane="controls" hidden>
    <h3>Keyboard &middot; Mouse</h3>${VB_KEYBOARD_LEGEND}
  </div>
</div>

<div class="loc-card" aria-hidden="true"><i></i><b>Quarry Sector 07 &middot; Basalt Bench &amp; Crystal Cavern</b><span>Breach Unit &mdash; Storm outside, rich ore &amp; thinning O2 inside</span></div>
  `;
}

export const VB_MENU_CONTENT: MenuContentConfig = {
  settingsStorageKey: VB_SETTINGS_KEY,
  defaultSettings: VB_DEFAULT_SETTINGS,
  qualityChoices: VB_QUALITY_CHOICES,
  keyboardLegendHtml: VB_KEYBOARD_LEGEND,
  buildMenuMarkup: buildVbMenuMarkup,
};
