/**
 * Isolated Saltline menu copy (`zh-CN` / `en`), localStorage settings schema, and screen HTML templates.
 * 隔离的 Saltline 双语菜单文案、本地设置默认架构与界面 HTML 模板（英文测试基线保持 100% 像素一致）。
 */

import { PLAYER_DIMS } from '../../../engine/core/config.js';
import type { LocaleId, MenuContentConfig, UserSettings } from '../../../engine/core/types.js';

export const SETTINGS_STORAGE_KEY = 'saltline.settings.v1';

export const DEFAULT_SETTINGS: UserSettings = {
  quality: 'auto',
  sens: 1,
  invertY: false,
  volume: 0.8,
  fov: PLAYER_DIMS.fov,
  lang: 'auto',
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

const ZH_KEYBOARD_LEGEND_HTML = `
  <dl class="keys">
<div><dt>移动</dt><dd><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dd></div>
<div><dt>视角</dt><dd>鼠标</dd></div>
<div><dt>开火</dt><dd>鼠标左键</dd></div>
<div><dt>瞄准</dt><dd>鼠标右键</dd></div>
<div><dt>换弹</dt><dd><kbd>R</kbd></dd></div>
<div><dt>切断中继</dt><dd>长按 <kbd>E</kbd></dd></div>
<div><dt>跳跃</dt><dd><kbd>Space</kbd></dd></div>
<div><dt>冲刺</dt><dd><kbd>Shift</kbd></dd></div>
<div><dt>下蹲</dt><dd><kbd>C</kbd> 或 <kbd>Ctrl</kbd></dd></div>
<div><dt>近战</dt><dd><kbd>F</kbd></dd></div>
<div><dt>暂停</dt><dd><kbd>Esc</kbd> 或 <kbd>P</kbd></dd></div>
  </dl>`;

const ZH_TOUCH_LEGEND_HTML = `
  <dl class="keys">
<div><dt>移动</dt><dd>左侧任意区域滑动</dd></div>
<div><dt>视角</dt><dd>右侧屏幕拖动</dd></div>
<div><dt>开火</dt><dd>长按 FIRE 并拖动追踪</dd></div>
<div><dt>瞄准</dt><dd>点击 AIM 切换</dd></div>
<div><dt>换弹</dt><dd>点击 RLD</dd></div>
<div><dt>跳跃</dt><dd>点击 JUMP</dd></div>
<div><dt>切断中继</dt><dd>靠近中继站长按 USE</dd></div>
<div><dt>冲刺</dt><dd>推满左侧摇杆</dd></div>
  </dl>`;

const LANG_ROW_HTML = (label: string, autoLabel: string) => `
    <div class="row" data-row="lang"><label id="l-lang">${label}</label>
      <div class="seg" role="group" aria-labelledby="l-lang">
        <button data-lang="auto" aria-pressed="false">${autoLabel}</button>
        <button data-lang="zh-CN" aria-pressed="false">中文</button>
        <button data-lang="en" aria-pressed="false">EN</button>
      </div></div>`;

export function buildMenuMarkup(locale: LocaleId = 'en'): string {
  if (locale === 'zh-CN') {
    return `
<div class="m-veil"></div>
<div class="m-bars"><i></i><i></i></div>

<section class="m-screen m-title" data-s="title" aria-label="Saltline">
  <div class="m-title-main">
    <div class="m-eyebrow"><span class="m-tag">B4</span><span>港务局破壁特遣队</span><span class="m-dim">盐线码头终端 \xB7 05:42</span></div>
    <h1 class="m-word">SALTLINE</h1>
    <p class="m-premise">港口安保网络已全面失控。切断三处上行中继，杀向撤离接应艇。</p>
    <div class="m-actions">
      <button class="btn primary" data-act="deploy">部署行动</button>
      <button class="btn" data-act="settings">设置</button>
      <button class="btn m-only-narrow" data-act="controls">按键说明</button>
    </div>
    <p class="m-note">全部场景材质、机械单位与合成音效均在浏览器本地实时生成，无需下载额外资源。</p>
  </div>
  <aside class="m-legend" aria-label="操作速览">
    <div><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 移动</span><span><kbd>鼠标</kbd> 视角</span><span><kbd>左键</kbd> 开火</span><span><kbd>右键</kbd> 瞄准</span><span><kbd>R</kbd> 换弹</span></div>
    <div><span><kbd>E</kbd> 切断中继</span><span><kbd>Space</kbd> 跳跃</span><span><kbd>Shift</kbd> 冲刺</span><span><kbd>C</kbd> 下蹲</span><span><kbd>Esc</kbd> 暂停</span></div>
    <div class="lg-touch"><em>触屏</em><span>左指移动</span><span>右指视角</span><span>屏幕按钮开火 \xB7 瞄准 \xB7 换弹 \xB7 跳跃</span></div>
  </aside>
</section>

<section class="m-screen m-card" data-s="paused" aria-label="已暂停">
  <div class="m-k">行动暂缓</div>
  <h2 class="m-h">已暂停</h2>
  <p class="m-line" data-f="lookmode"></p>
  <div class="m-actions col">
    <button class="btn primary" data-act="resume">继续行动</button>
    <button class="btn" data-act="settings">设置</button>
    <button class="btn" data-act="controls">按键说明</button>
    <button class="btn" data-act="restart">重新开始</button>
  </div>
</section>

<section class="m-screen m-card m-dead" data-s="dead" aria-label="信号丢失">
  <div class="m-k">破壁手阵亡</div>
  <h2 class="m-h">信号中断</h2>
  <dl class="m-stats"><div><dt>存活时间</dt><dd data-f="dead-time">00:00</dd></div><div><dt>已切断中继</dt><dd data-f="dead-relays">0/3</dd></div></dl>
  <div class="m-actions col"><button class="btn primary" data-act="retry">再次挑战</button></div>
</section>

<section class="m-screen m-card m-debrief" data-s="complete" aria-label="行动报告">
  <div class="m-k">4 号泊位 \xB7 行动总结</div>
  <h2 class="m-h">盐线已瘫痪</h2>
  <div class="m-rating"><span>评级</span><b data-f="rating">干脆利落</b></div>
  <dl class="m-stats">
    <div><dt>耗时</dt><dd data-f="time">00:00</dd></div>
    <div><dt>命中率</dt><dd data-f="acc">0%</dd></div>
    <div><dt>摧毁机械</dt><dd data-f="kills">0</dd></div>
    <div><dt>重试次数</dt><dd data-f="retries">0</dd></div>
  </dl>
  <div class="m-actions col"><button class="btn primary" data-act="redeploy">再次部署</button></div>
</section>

<div class="panel" role="dialog" aria-modal="true" aria-label="设置与按键" tabindex="-1" hidden>
  <header class="panel-h">
    <div class="tabs" role="tablist">
      <button class="tab" role="tab" data-tab="settings" aria-selected="true">设置</button>
      <button class="tab" role="tab" data-tab="controls" aria-selected="false">按键</button>
    </div>
    <button class="btn small" data-act="close-panel">关闭</button>
  </header>
  <div class="panel-b" data-pane="settings">
    ${LANG_ROW_HTML('语言 / Language', '自动')}
    <div class="row"><label id="l-q">画质等级</label>
      <div class="seg" role="group" aria-labelledby="l-q">${QUALITY_CHOICES.map((q) => `<button data-q="${q}" aria-pressed="false">${q === 'low' ? '低' : q === 'medium' ? '中' : q === 'high' ? '高' : '极高'}</button>`).join('')}</div></div>
    <div class="row"><label for="s-sens">鼠标灵敏度</label><div class="slider"><input id="s-sens" type="range" min="0.2" max="3" step="0.05"><output data-o="sens"></output></div></div>
    <div class="row"><label id="l-inv">反转 Y 轴</label><button class="toggle" data-act="invert" aria-labelledby="l-inv" aria-pressed="false"><i></i><span>关闭</span></button></div>
    <div class="row"><label for="s-vol">主音量</label><div class="slider"><input id="s-vol" type="range" min="0" max="100" step="1"><output data-o="vol"></output></div></div>
    <div class="row"><label for="s-fov">视野角度 (FOV)</label><div class="slider"><input id="s-fov" type="range" min="60" max="95" step="1"><output data-o="fov"></output></div></div>
    <div class="row" data-row="fs"><label id="l-fs">显示模式</label><button class="btn small" data-act="fullscreen" aria-labelledby="l-fs fs-t"><span id="fs-t">进入全屏</span></button></div>
    <p class="panel-note" data-f="qnote"></p>
  </div>
  <div class="panel-b" data-pane="controls" hidden>
    <h3>键盘 \xB7 鼠标</h3>${ZH_KEYBOARD_LEGEND_HTML}
    <p class="panel-note">若浏览器未能锁定鼠标，可按住鼠标键拖动视角（左键同时开火，右键同时瞄准）。方向键或 <kbd>I</kbd><kbd>J</kbd><kbd>K</kbd><kbd>L</kbd> 可转向，<kbd>Enter</kbd> 开火。</p>
    <h3>触屏</h3>${ZH_TOUCH_LEGEND_HTML}
    <h3>手柄</h3>
    <p class="panel-note">双摇杆移动与视角 \xB7 RT 开火 \xB7 LT 瞄准 \xB7 A 跳跃 \xB7 B 下蹲 \xB7 X 换弹 \xB7 Y 切断中继 \xB7 L3 冲刺 \xB7 Start 暂停。</p>
  </div>
</div>

<div class="loc-card" aria-hidden="true"><i></i><b>盐线码头终端 \xB7 4 号泊位 \xB7 05:42</b><span>港务局破壁特遣队 — 单兵行动，无后援增援</span></div>
  `;
  }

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
    ${LANG_ROW_HTML('Language / 语言', 'Auto')}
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
