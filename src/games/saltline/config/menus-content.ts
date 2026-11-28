/**
 * Isolated Saltline menu copy, localStorage settings schema, and screen HTML templates.
 * 隔离的 Saltline 菜单文案、本地设置默认架构与界面 HTML 模板（阶段二可直接替换）。
 */

import { PLAYER_DIMS } from '../../../engine/core/config.js';
import type { MenuContentConfig, UserSettings } from '../../../engine/core/types.js';

export const SETTINGS_STORAGE_KEY = 'saltline.settings.v1';

export const DEFAULT_SETTINGS: UserSettings = {
  quality: 'auto',
  sens: 1,
  invertY: false,
  volume: 0.8,
  fov: PLAYER_DIMS.fov,
};

export const QUALITY_CHOICES: ReadonlyArray<Exclude<UserSettings['quality'], 'auto'>> = [
  'low',
  'medium',
  'high',
  'ultra',
];

export const KEYBOARD_LEGEND_HTML = `
  <dl class="keys">
<div><dt>Move</dt><dd><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dd></div>
<div><dt>Look</dt><dd>Mouse</dd></div>
<div><dt>Fire</dt><dd>Left button</dd></div>
<div><dt>Aim</dt><dd>Right button</dd></div>
<div><dt>Reload</dt><dd><kbd>R</kbd></dd></div>
<div><dt>Cut relay</dt><dd>Hold <kbd>E</kbd></dd></div>
<div><dt>Jump</dt><dd><kbd>Space</kbd></dd></div>
<div><dt>Sprint</dt><dd><kbd>Shift</kbd></dd></div>
<div><dt>Crouch</dt><dd><kbd>C</kbd> or <kbd>Ctrl</kbd></dd></div>
<div><dt>Melee</dt><dd><kbd>F</kbd></dd></div>
<div><dt>Pause</dt><dd><kbd>Esc</kbd> or <kbd>P</kbd></dd></div>
  </dl>`;

export const TOUCH_LEGEND_HTML = `
  <dl class="keys">
<div><dt>Move</dt><dd>Left thumb, anywhere</dd></div>
<div><dt>Look</dt><dd>Drag the right side</dd></div>
<div><dt>Fire</dt><dd>Hold FIRE, drag to track</dd></div>
<div><dt>Aim</dt><dd>AIM toggles</dd></div>
<div><dt>Reload</dt><dd>RLD</dd></div>
<div><dt>Jump</dt><dd>JUMP</dd></div>
<div><dt>Cut relay</dt><dd>Hold USE at a relay</dd></div>
<div><dt>Sprint</dt><dd>Push the stick fully forward</dd></div>
  </dl>`;

export function buildMenuMarkup(): string {
  return `
<div class="m-veil"></div>
<div class="m-bars"><i></i><i></i></div>

<section class="m-screen m-title" data-s="title" aria-label="Saltline">
  <div class="m-title-main">
    <div class="m-eyebrow"><span class="m-tag">B4</span><span>Port Authority Breach Unit</span><span class="m-dim">Saltline Terminal \xB7 05:42</span></div>
    <h1 class="m-word">SALTLINE</h1>
    <p class="m-premise">The port\u2019s security net has gone feral. Cut its three uplinks. Reach the boat.</p>
    <div class="m-actions">
      <button class="btn primary" data-act="deploy">Deploy</button>
      <button class="btn" data-act="settings">Settings</button>
      <button class="btn m-only-narrow" data-act="controls">Controls</button>
    </div>
    <p class="m-note">Every surface, machine and sound is generated in your browser. Nothing is downloaded.</p>
  </div>
  <aside class="m-legend" aria-label="Controls at a glance">
    <div><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</span><span><kbd>Mouse</kbd> Look</span><span><kbd>LMB</kbd> Fire</span><span><kbd>RMB</kbd> Aim</span><span><kbd>R</kbd> Reload</span></div>
    <div><span><kbd>E</kbd> Cut relay</span><span><kbd>Space</kbd> Jump</span><span><kbd>Shift</kbd> Sprint</span><span><kbd>C</kbd> Crouch</span><span><kbd>Esc</kbd> Pause</span></div>
    <div class="lg-touch"><em>Touch</em><span>Left thumb moves</span><span>Right thumb looks</span><span>Fire \xB7 Aim \xB7 Reload \xB7 Jump on screen</span></div>
  </aside>
</section>

<section class="m-screen m-card" data-s="paused" aria-label="Paused">
  <div class="m-k">Operation on hold</div>
  <h2 class="m-h">Paused</h2>
  <p class="m-line" data-f="lookmode"></p>
  <div class="m-actions col">
    <button class="btn primary" data-act="resume">Resume</button>
    <button class="btn" data-act="settings">Settings</button>
    <button class="btn" data-act="controls">Controls</button>
    <button class="btn" data-act="restart">Restart mission</button>
  </div>
</section>

<section class="m-screen m-card m-dead" data-s="dead" aria-label="Signal lost">
  <div class="m-k">Breacher down</div>
  <h2 class="m-h">Signal lost</h2>
  <dl class="m-stats"><div><dt>Time survived</dt><dd data-f="dead-time">00:00</dd></div><div><dt>Relays cut</dt><dd data-f="dead-relays">0/3</dd></div></dl>
  <div class="m-actions col"><button class="btn primary" data-act="retry">Retry</button></div>
</section>

<section class="m-screen m-card m-debrief" data-s="complete" aria-label="Debrief">
  <div class="m-k">Berth 4 \xB7 Debrief</div>
  <h2 class="m-h">Saltline is dark</h2>
  <div class="m-rating"><span>Rating</span><b data-f="rating">Clean</b></div>
  <dl class="m-stats">
    <div><dt>Time</dt><dd data-f="time">00:00</dd></div>
    <div><dt>Accuracy</dt><dd data-f="acc">0%</dd></div>
    <div><dt>Machines destroyed</dt><dd data-f="kills">0</dd></div>
    <div><dt>Retries</dt><dd data-f="retries">0</dd></div>
  </dl>
  <div class="m-actions col"><button class="btn primary" data-act="redeploy">Redeploy</button></div>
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
      <div class="seg" role="group" aria-labelledby="l-q">${QUALITY_CHOICES.map((q) => `<button data-q="${q}" aria-pressed="false">${q}</button>`).join('')}</div></div>
    <div class="row"><label for="s-sens">Mouse sensitivity</label><div class="slider"><input id="s-sens" type="range" min="0.2" max="3" step="0.05"><output data-o="sens"></output></div></div>
    <div class="row"><label id="l-inv">Invert Y</label><button class="toggle" data-act="invert" aria-labelledby="l-inv" aria-pressed="false"><i></i><span>Off</span></button></div>
    <div class="row"><label for="s-vol">Master volume</label><div class="slider"><input id="s-vol" type="range" min="0" max="100" step="1"><output data-o="vol"></output></div></div>
    <div class="row"><label for="s-fov">Field of view</label><div class="slider"><input id="s-fov" type="range" min="60" max="95" step="1"><output data-o="fov"></output></div></div>
    <div class="row" data-row="fs"><label id="l-fs">Display</label><button class="btn small" data-act="fullscreen" aria-labelledby="l-fs fs-t"><span id="fs-t">Enter fullscreen</span></button></div>
    <p class="panel-note" data-f="qnote"></p>
  </div>
  <div class="panel-b" data-pane="controls" hidden>
    <h3>Keyboard \xB7 Mouse</h3>${KEYBOARD_LEGEND_HTML}
    <p class="panel-note">If the browser will not capture the mouse, hold a mouse button and drag to look (left also fires, right also aims). Arrow keys or <kbd>I</kbd><kbd>J</kbd><kbd>K</kbd><kbd>L</kbd> turn, <kbd>Enter</kbd> fires.</p>
    <h3>Touch</h3>${TOUCH_LEGEND_HTML}
    <h3>Gamepad</h3>
    <p class="panel-note">Sticks move and look \xB7 RT fire \xB7 LT aim \xB7 A jump \xB7 B crouch \xB7 X reload \xB7 Y cut relay \xB7 L3 sprint \xB7 Start pause.</p>
  </div>
</div>

<div class="loc-card" aria-hidden="true"><i></i><b>Saltline Terminal \xB7 Berth 4 \xB7 05:42</b><span>Port Authority Breach Unit \u2014 one breacher, no backup</span></div>
  `;
}

export const SALTLINE_MENU_CONTENT: MenuContentConfig = {
  settingsStorageKey: SETTINGS_STORAGE_KEY,
  defaultSettings: DEFAULT_SETTINGS,
  qualityChoices: QUALITY_CHOICES,
  keyboardLegendHtml: KEYBOARD_LEGEND_HTML,
  touchLegendHtml: TOUCH_LEGEND_HTML,
  buildMenuMarkup,
};
