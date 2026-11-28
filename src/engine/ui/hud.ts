/**
 * Military-terminal HUD: 2168px scrolling compass tape, objective pips, crosshair/hitmarkers, damage arcs & radio subtitles.
 * 军用终端风格 HUD：顶部滚动罗盘、目标格、准星、受击方向弧、交互圆环与无线电字幕。
 */

import * as THREE from 'three';
import type { GameContext, HudMarker, HudModule } from '../core/types.js';

const COMPASS_PX_PER_DEG = 4;
const COMPASS_MIN_DEG = -90;
const COMPASS_MAX_DEG = 450;
const CARDINAL_LABELS: Record<number, string> = {
  0: 'N',
  45: 'NE',
  90: 'E',
  135: 'SE',
  180: 'S',
  225: 'SW',
  270: 'W',
  315: 'NW',
};
const PROMPT_CIRCUMFERENCE = 2 * Math.PI * 19;

function makeEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  html?: string | null
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (html != null) el.innerHTML = html;
  return el;
}

interface DamageArcSlot {
  el: HTMLDivElement;
  life: number;
  max?: number;
  src: THREE.Vector3;
  op: number;
  rot: number;
}

interface MarkerBinding extends HudMarker {
  cEl: HTMLDivElement;
  wEl: HTMLDivElement;
  cDist: HTMLElement;
  wDist: HTMLElement;
  lastD: number;
  lastC: number;
  lastW: string;
  vis: unknown;
}

interface FeedEntry {
  el: HTMLElement;
  life: number;
  weak: boolean;
  out?: boolean;
}

export function createHud(ctx: GameContext): HudModule {
  const uiRoot = document.getElementById('ui') as HTMLElement;
  const root = makeEl('div', 'hud');
  root.setAttribute('aria-hidden', 'true');

  const compassEl = makeEl('div', 'h-compass');
  const tapeEl = makeEl('div', 'h-tape');
  let tapeMarkup = '';
  for (let deg = COMPASS_MIN_DEG; deg <= COMPASS_MAX_DEG; deg += 5) {
    const leftPx = (deg - COMPASS_MIN_DEG) * COMPASS_PX_PER_DEG;
    const normDeg = ((deg % 360) + 360) % 360;
    const isMajor = normDeg % 45 === 0;
    const isMed = normDeg % 15 === 0;
    tapeMarkup += `<i class="${isMajor ? 'mj' : isMed ? 'md' : 'mn'}" style="left:${leftPx}px"></i>`;
    if (isMajor) {
      tapeMarkup += `<b class="${normDeg % 90 === 0 ? 'card' : 'ic'}" style="left:${leftPx}px">${CARDINAL_LABELS[normDeg]}</b>`;
    } else if (isMed) {
      tapeMarkup += `<b class="num" style="left:${leftPx}px">${String(normDeg).padStart(3, '0')}</b>`;
    }
  }
  tapeEl.innerHTML = tapeMarkup;

  const tapeWrap = makeEl('div', 'h-tape-wrap');
  tapeWrap.appendChild(tapeEl);
  const cMarksEl = makeEl('div', 'h-cmarks');
  const headingEl = makeEl('div', 'h-heading', '000');
  compassEl.append(tapeWrap, makeEl('i', 'h-needle'), cMarksEl, headingEl);

  const objBox = makeEl(
    'div',
    'h-obj',
    `<div class="h-k">${ctx.i18n.t('hud.objective')}</div><div class="h-obj-t"></div><div class="h-relays"><span>${ctx.i18n.t('hud.relays')}</span><i></i><i></i><i></i><b>0/3</b></div>`
  );
  const objTitleEl = objBox.querySelector('.h-k') as HTMLElement;
  const objTextEl = objBox.querySelector('.h-obj-t') as HTMLElement;
  const relaysWrap = objBox.querySelector('.h-relays') as HTMLElement;
  const relaysTitleEl = relaysWrap.querySelector('span') as HTMLElement;
  const relaysCountEl = relaysWrap.querySelector('b') as HTMLElement;
  let relayPips = [...relaysWrap.querySelectorAll('i')] as HTMLElement[];

  const warnEl = makeEl('div', 'h-warn');
  const crossEl = makeEl(
    'div',
    'h-cross',
    '<i class="c-t"></i><i class="c-b"></i><i class="c-l"></i><i class="c-r"></i><i class="c-dot"></i>'
  );
  const crossBars = crossEl.querySelectorAll('i');
  const hitEl = makeEl('div', 'h-hit', '<i></i><i></i><i></i><i></i>');

  const arcsWrap = makeEl('div', 'h-arcs');
  const arcs: DamageArcSlot[] = [];
  for (let i = 0; i < 4; i++) {
    const arcEl = makeEl(
      'div',
      'h-arc',
      '<svg viewBox="-100 -100 200 200"><path d="M -38 -84 A 92 92 0 0 1 38 -84" /><path class="tip" d="M -7 -97 L 0 -106 L 7 -97" /></svg>'
    );
    arcsWrap.appendChild(arcEl);
    arcs.push({
      el: arcEl,
      life: 0,
      src: new THREE.Vector3(),
      op: -1,
      rot: 1e9,
    });
  }

  const promptEl = makeEl(
    'div',
    'h-prompt',
    `<svg viewBox="-24 -24 48 48"><circle class="bg" r="19"/><circle class="fg" r="19" stroke-dasharray="${PROMPT_CIRCUMFERENCE.toFixed(2)}" stroke-dashoffset="${PROMPT_CIRCUMFERENCE.toFixed(2)}" transform="rotate(-90)"/></svg><span class="h-key">E</span><span class="h-plabel"></span>`
  );
  const promptFg = promptEl.querySelector('.fg') as SVGElement;
  const promptKeyEl = promptEl.querySelector('.h-key') as HTMLElement;
  const promptLabelEl = promptEl.querySelector('.h-plabel') as HTMLElement;

  const feedEl = makeEl('div', 'h-feed');
  const msgEl = makeEl('div', 'h-msg');
  const healthBox = makeEl(
    'div',
    'h-health',
    `<div class="h-k">${ctx.i18n.t('hud.vitals')}</div><div class="h-hp-row"><b class="h-hp-n">100</b><div class="h-hp-bar">` +
      '<i></i>'.repeat(10) +
      '</div></div>'
  );
  const healthTitleEl = healthBox.querySelector('.h-k') as HTMLElement;
  const hpNumEl = healthBox.querySelector('.h-hp-n') as HTMLElement;
  const hpSegs = [...healthBox.querySelectorAll('.h-hp-bar i')] as HTMLElement[];

  const ammoBox = makeEl(
    'div',
    'h-ammo',
    '<div class="h-cue"></div><div class="h-ammo-row"><b class="h-ammo-n">30</b><span class="h-ammo-r">120</span></div><div class="h-pips"></div><div class="h-wname"></div>'
  );
  const ammoNumEl = ammoBox.querySelector('.h-ammo-n') as HTMLElement;
  const reserveEl = ammoBox.querySelector('.h-ammo-r') as HTMLElement;
  const ammoPipsWrap = ammoBox.querySelector('.h-pips') as HTMLElement;
  const weaponNameEl = ammoBox.querySelector('.h-wname') as HTMLElement;
  const ammoCueEl = ammoBox.querySelector('.h-cue') as HTMLElement;

  const worldMarksEl = makeEl('div', 'h-marks');
  root.append(worldMarksEl, compassEl, objBox, warnEl, arcsWrap, crossEl, hitEl, promptEl, feedEl, msgEl, healthBox, ammoBox);
  uiRoot.appendChild(root);

  const commsEl = makeEl('div', 'comms', `<span class="comms-who">${ctx.i18n.t('hud.control')}</span><span class="comms-t"></span>`);
  commsEl.setAttribute('role', 'status');
  commsEl.setAttribute('aria-live', 'polite');
  const commsWhoEl = commsEl.querySelector('.comms-who') as HTMLElement;
  const commsTextEl = commsEl.querySelector('.comms-t') as HTMLElement;
  uiRoot.appendChild(commsEl);

  let visible = false;
  let compassWidth = 420;
  let viewW = innerWidth;
  let viewH = innerHeight;

  const cache: {
    ammo: number;
    mag: number;
    reserve: number;
    name: string | null;
    cue: string | null;
    low: boolean | null;
    hp: number;
    hpSeg: number;
    hurt: boolean | null;
    head: number;
    tapeX: number;
    gap: number;
    crossOn: boolean | null;
    promptOn: boolean | null;
    promptText: string | null;
    promptT: number;
    promptKey: string | null;
    marksOn: boolean | null;
    done: number;
    total: number;
  } = {
    ammo: -1,
    mag: -1,
    reserve: -1,
    name: null,
    cue: null,
    low: null,
    hp: -1,
    hpSeg: -1,
    hurt: null,
    head: -1,
    tapeX: 1e9,
    gap: -1,
    crossOn: null,
    promptOn: null,
    promptText: null,
    promptT: -1,
    promptKey: null,
    marksOn: null,
    done: -1,
    total: -1,
  };

  let ammoPipEls: HTMLElement[] = [];
  let objTarget = '';
  let objChars = 0;
  let objAccum = 0;
  const radioQueue: Array<{ text: string; secs: number }> = [];
  let activeRadio: { text: string; secs: number } | null = null;
  let radioChars = 0;
  let radioAccum = 0;
  let radioHold = 0;
  let warnTimer = 0;
  let msgTimer = 0;
  const feedItems: FeedEntry[] = [];
  let markers: MarkerBinding[] = [];
  const projVec = new THREE.Vector3();
  let lastKillFeed: FeedEntry | null = null;
  let lastKillFrame = -1;

  function onResize(): void {
    viewW = innerWidth;
    viewH = innerHeight;
    compassWidth = compassEl.clientWidth || Math.min(420, viewW * 0.6);
    cache.tapeX = 1e9;
    cache.gap = -1;
    for (const m of markers) {
      m.lastC = 1e9;
      m.lastW = '';
    }
  }
  addEventListener('resize', onResize);

  ctx.events.on('player:hitEnemy', (ev: { killed?: boolean; weak?: boolean; part?: string } | null) => {
    const kind = ev && ev.killed ? 'kill' : ev && (ev.weak || ev.part === 'weak') ? 'weak' : 'hit';
    api.hitmarker(kind);
    if (ev && ev.killed && ev.weak && lastKillFeed && lastKillFrame === ctx.time.frame && !lastKillFeed.weak) {
      lastKillFeed.weak = true;
      lastKillFeed.el.innerHTML += `<em>${ctx.i18n.t('hud.weakPoint')}</em>`;
    }
  });

  ctx.events.on('enemy:killed', (ev: { type?: string; enemy?: { type?: string } } | null) => {
    const rawType = String((ev && (ev.type || (ev.enemy && ev.enemy.type))) || 'machine').toLowerCase();
    const typeKey = `hud.enemy.${rawType}`;
    const localized = ctx.i18n.t(typeKey);
    const typeName = localized === typeKey ? rawType.toUpperCase() : localized;
    lastKillFeed = api.feed!(ctx.i18n.t('hud.destroyed', { name: typeName }));
    lastKillFrame = ctx.time.frame;
  });

  ctx.events.on('i18n:change', () => {
    objTitleEl.textContent = ctx.i18n.t('hud.objective');
    relaysTitleEl.textContent = ctx.i18n.t('hud.relays');
    healthTitleEl.textContent = ctx.i18n.t('hud.vitals');
    commsWhoEl.textContent = ctx.i18n.t('hud.control');
    cache.cue = null;
  });

  ctx.events.on('player:hit', (ev: { fromPos?: THREE.Vector3 | null } | null) => {
    if (!ev || !ev.fromPos) return;
    let slot = arcs[0];
    for (const arc of arcs) {
      if (arc.life <= 0) {
        slot = arc;
        break;
      }
      if (arc.life < slot.life) slot = arc;
    }
    slot.src.copy(ev.fromPos);
    slot.life = 1.5;
    slot.max = 1.5;
  });

  const api: HudModule = {
    root,
    show(on: boolean): void {
      on = !!on;
      if (on !== visible) {
        visible = on;
        root.classList.toggle('on', on);
        if (on) onResize();
      }
    },

    setObjective(text: string): void {
      text = text || '';
      if (text !== objTarget) {
        objTarget = text;
        objChars = 0;
        objAccum = 0;
        objTextEl.textContent = '';
        objBox.classList.toggle('has', !!text);
        objBox.classList.remove('flash');
        void objBox.offsetWidth;
        objBox.classList.add('flash');
      }
    },

    setRelays(done: number, total: number): void {
      if (done === cache.done && total === cache.total) return;
      if (total !== cache.total) {
        relayPips.forEach((el) => el.remove());
        relayPips = [];
        for (let i = 0; i < total; i++) {
          const pip = document.createElement('i');
          relaysWrap.insertBefore(pip, relaysCountEl);
          relayPips.push(pip);
        }
      }
      cache.done = done;
      cache.total = total;
      relayPips.forEach((pip, idx) => pip.classList.toggle('cut', idx < done));
      relaysCountEl.textContent = `${done}/${total}`;
      relaysWrap.classList.toggle('all', done >= total && total > 0);
    },

    setMarkers(list: HudMarker[]): void {
      for (const m of markers) {
        m.cEl.remove();
        m.wEl.remove();
      }
      markers = (list || []).map((item) => {
        const cEl = makeEl('div', 'h-cm ' + (item.kind || 'relay'), `<i></i><b>${item.short || ''}</b><span></span>`);
        const wEl = makeEl('div', 'h-wm ' + (item.kind || 'relay'), `<i></i><b>${item.short || ''}</b><span></span>`);
        cMarksEl.appendChild(cEl);
        worldMarksEl.appendChild(wEl);
        return {
          ...item,
          cEl,
          wEl,
          cDist: cEl.querySelector('span') as HTMLElement,
          wDist: wEl.querySelector('span') as HTMLElement,
          lastD: -1,
          lastC: 1e9,
          lastW: '',
          vis: null,
        };
      });
    },

    setPrompt(label: string | null, progress = 0): void {
      const active = !!label;
      if (active !== cache.promptOn) {
        cache.promptOn = active;
        promptEl.classList.toggle('on', active);
        if (ctx.input.setPrompt) ctx.input.setPrompt(active);
      }
      if (!active) return;

      const keyLabel = ctx.input.touch ? 'USE' : ctx.input.gamepad && !ctx.input.locked ? 'Y' : 'E';
      if (keyLabel !== cache.promptKey) {
        cache.promptKey = keyLabel;
        promptKeyEl.textContent = keyLabel;
        promptKeyEl.classList.toggle('wide', keyLabel.length > 1);
      }
      const promptStr = `Hold ${keyLabel} \u2014 ${label}`;
      if (promptStr !== cache.promptText) {
        cache.promptText = promptStr;
        promptLabelEl.textContent = promptStr;
      }
      const stepped = Math.round(progress * 200) / 200;
      if (stepped !== cache.promptT) {
        cache.promptT = stepped;
        promptFg.setAttribute('stroke-dashoffset', (PROMPT_CIRCUMFERENCE * (1 - stepped)).toFixed(2));
        promptEl.classList.toggle('busy', stepped > 0);
      }
    },

    radio(text: string, secs = 4.5): void {
      if (text) radioQueue.push({ text, secs });
    },

    clearRadio(): void {
      radioQueue.length = 0;
      activeRadio = null;
      commsEl.classList.remove('on');
    },

    warn(text: string, secs = 3): void {
      warnEl.textContent = text;
      warnTimer = secs;
      warnEl.classList.remove('on');
      void warnEl.offsetWidth;
      warnEl.classList.add('on');
    },

    message(text: string, secs = 3): void {
      msgEl.textContent = text || '';
      msgTimer = text ? secs : 0;
      msgEl.classList.toggle('on', !!text);
    },

    feed(html: string): FeedEntry {
      const el = makeEl('div', 'h-fl', html);
      feedEl.appendChild(el);
      const entry: FeedEntry = { el, life: 4.2, weak: false };
      feedItems.push(entry);
      while (feedItems.length > 4) feedItems.shift()!.el.remove();
      return entry;
    },

    hitmarker(kind = 'hit'): void {
      hitEl.className = 'h-hit ' + kind;
      const scale = kind === 'weak' || kind === 'kill' ? 1.5 : 1.15;
      try {
        hitEl.animate(
          [
            { opacity: 1, transform: `translate(-50%,-50%) scale(${scale})` },
            { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.35 },
            { opacity: 0, transform: 'translate(-50%,-50%) scale(0.92)' },
          ],
          { duration: kind === 'kill' ? 420 : 240, easing: 'ease-out' }
        );
      } catch {
        // Ignore WAAPI fallback errors
      }
    },

    reset(): void {
      radioQueue.length = 0;
      activeRadio = null;
      commsEl.classList.remove('on');
      for (const f of feedItems) f.el.remove();
      feedItems.length = 0;
      for (const a of arcs) a.life = 0;
      warnTimer = 0;
      warnEl.classList.remove('on');
      api.message('');
      api.setPrompt!(null);
      api.setObjective('');
      cache.hp = -1;
    },

    update,
  };

  function update(dt: number): void {
    stepRadio(dt);
    if (!visible) return;

    const player = ctx.player;
    const weapon = ctx.weapon || ({} as Record<string, any>);
    const camera = ctx.camera;
    const ads = player.ads || 0;

    let headingDeg = ((-player.yaw * 180) / Math.PI) % 360;
    if (headingDeg < 0) headingDeg += 360;

    const tapeX = Math.round((compassWidth / 2 - (headingDeg - COMPASS_MIN_DEG) * COMPASS_PX_PER_DEG) * 2) / 2;
    if (tapeX !== cache.tapeX) {
      cache.tapeX = tapeX;
      tapeEl.style.transform = `translate3d(${tapeX}px,0,0)`;
    }

    const headInt = Math.round(headingDeg) % 360;
    if (headInt !== cache.head) {
      cache.head = headInt;
      headingEl.textContent = String(headInt).padStart(3, '0');
    }

    const marksOn = ads < 0.5;
    if (marksOn !== cache.marksOn) {
      cache.marksOn = marksOn;
      worldMarksEl.classList.toggle('off', !marksOn);
    }

    if (markers.length) {
      camera.updateMatrixWorld();
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      const maxOffset = compassWidth / 2 - 14;

      for (const m of markers) {
        const dx = m.pos.x - player.pos.x;
        const dz = m.pos.z - player.pos.z;
        const dist = Math.round(Math.hypot(dx, dz));
        if (dist !== m.lastD) {
          m.lastD = dist;
          const label = dist + 'm';
          m.cDist.textContent = label;
          m.wDist.textContent = label;
        }

        let relAng = (Math.atan2(dx, -dz) * 180) / Math.PI - headingDeg;
        relAng = ((relAng + 540) % 360) - 180;
        const cx = Math.round(Math.max(-maxOffset, Math.min(maxOffset, relAng * COMPASS_PX_PER_DEG)));
        if (cx !== m.lastC) {
          m.lastC = cx;
          m.cEl.style.transform = `translate3d(${cx}px,0,0)`;
          m.cEl.classList.toggle('edge', Math.abs(cx) >= maxOffset);
        }

        projVec.set(m.pos.x, m.pos.y + (m.kind === 'extract' ? 1.2 : 1.9), m.pos.z).project(camera);
        let offscreen = false;
        if (projVec.z > 1) {
          offscreen = true;
          projVec.x = -projVec.x;
          projVec.y = -projVec.y;
        }
        if (offscreen || Math.abs(projVec.x) > 0.9 || Math.abs(projVec.y) > 0.82) {
          offscreen = true;
          const k = Math.max(Math.abs(projVec.x) / 0.9, Math.abs(projVec.y) / 0.82, 0.001);
          projVec.x /= k;
          projVec.y /= k;
          if (projVec.z > 1) {
            const k2 = Math.max(Math.abs(projVec.x) / 0.9, Math.abs(projVec.y) / 0.82);
            if (k2 < 0.999) {
              projVec.x /= k2;
              projVec.y /= k2;
            }
          }
        }
        const sx = Math.round((projVec.x * 0.5 + 0.5) * viewW);
        const sy = Math.round((-projVec.y * 0.5 + 0.5) * viewH);
        const dim = !offscreen && Math.hypot(projVec.x, projVec.y * 0.6) < 0.16;
        const key = `${sx},${sy}${offscreen ? 'o' : ''}${dist < 3 ? 'n' : ''}${dim ? 'd' : ''}`;
        if (key !== m.lastW) {
          m.lastW = key;
          m.wEl.style.transform = `translate3d(${sx}px,${sy}px,0)`;
          m.wEl.classList.toggle('offscreen', offscreen);
          m.wEl.classList.toggle('near', dist < 3);
          m.wEl.classList.toggle('dim', dim);
        }
      }
    }

    const crossVisible = ads <= 0.6 && player.alive && weapon.state !== 'reloading_hidden';
    if (crossVisible !== cache.crossOn) {
      cache.crossOn = crossVisible;
      crossEl.classList.toggle('off', !crossVisible);
    }
    if (crossVisible) {
      const spread = typeof weapon.spread === 'number' ? weapon.spread : 0.012;
      const halfFovRad = (camera.fov * Math.PI) / 360;
      let gap = (Math.tan(spread) / Math.tan(halfFovRad)) * (viewH / 2) + 4 + (player.sprinting ? 10 : 0);
      gap = Math.round(Math.max(4, Math.min(70, gap)) * 2) / 2;
      if (gap !== cache.gap) {
        cache.gap = gap;
        crossBars[0].style.transform = `translate3d(-50%,${-gap}px,0) translateY(-100%)`;
        crossBars[1].style.transform = `translate3d(-50%,${gap}px,0)`;
        crossBars[2].style.transform = `translate3d(${-gap}px,-50%,0) translateX(-100%)`;
        crossBars[3].style.transform = `translate3d(${gap}px,-50%,0)`;
      }
    }

    const magSize = Math.max(1, Math.min(60, (weapon.magSize | 0) || 30));
    const ammo = Math.max(0, weapon.ammo | 0);
    const reserve = Math.max(0, weapon.reserve | 0);
    if (magSize !== cache.mag) {
      cache.mag = magSize;
      ammoPipsWrap.innerHTML = '<i></i>'.repeat(magSize);
      ammoPipEls = [...ammoPipsWrap.children] as HTMLElement[];
      cache.ammo = -1;
    }
    if (ammo !== cache.ammo) {
      cache.ammo = ammo;
      ammoNumEl.textContent = String(ammo).padStart(2, '0');
      for (let i = 0; i < ammoPipEls.length; i++) ammoPipEls[i].className = i < ammo ? '' : 'off';
    }
    if (reserve !== cache.reserve) {
      cache.reserve = reserve;
      reserveEl.textContent = String(reserve).padStart(3, '0');
    }
    if (weapon.name !== cache.name) {
      cache.name = weapon.name;
      weaponNameEl.textContent = weapon.name || '';
    }

    const lowAmmo = ammo <= Math.ceil(magSize * 0.27);
    const cue =
      weapon.state === 'reloading'
        ? ctx.i18n.t('hud.reloading')
        : ammo === 0
          ? reserve > 0
            ? ctx.input.touch
              ? ctx.i18n.t('hud.reload')
              : ctx.i18n.t('hud.reloadKey')
            : ctx.i18n.t('hud.empty')
          : lowAmmo
            ? ctx.i18n.t('hud.lowAmmo')
            : '';
    if (cue !== cache.cue) {
      cache.cue = cue;
      ammoCueEl.textContent = cue;
      ammoCueEl.className = 'h-cue' + (cue ? ' on' : '') + (ammo === 0 && weapon.state !== 'reloading' ? ' urgent' : '');
    }
    if (lowAmmo !== cache.low) {
      cache.low = lowAmmo;
      ammoBox.classList.toggle('low', lowAmmo);
    }

    const hp = Math.max(0, Math.ceil(player.health));
    const hurt = player.health < player.maxHealth - 0.5;
    if (hp !== cache.hp) {
      cache.hp = hp;
      hpNumEl.textContent = String(hp);
      const segs = Math.ceil((hp / player.maxHealth) * hpSegs.length);
      if (segs !== cache.hpSeg) {
        cache.hpSeg = segs;
        for (let i = 0; i < hpSegs.length; i++) hpSegs[i].className = i < segs ? '' : 'off';
        healthBox.classList.toggle('crit', segs <= 3);
      }
    }
    if (hurt !== cache.hurt) {
      cache.hurt = hurt;
      healthBox.classList.toggle('on', hurt);
    }

    for (const arc of arcs) {
      if (arc.life <= 0) {
        if (arc.op !== 0) {
          arc.op = 0;
          arc.el.style.opacity = '0';
        }
        continue;
      }
      arc.life -= dt;
      const ang = Math.atan2(arc.src.x - player.pos.x, -(arc.src.z - player.pos.z)) + player.yaw;
      const deg = Math.round((ang * 180) / Math.PI);
      if (deg !== arc.rot) {
        arc.rot = deg;
        arc.el.style.transform = `translate(-50%,-50%) rotate(${deg}deg)`;
      }
      const op = Math.round(Math.min(1, Math.max(0, arc.life / 0.6)) * 20) / 20;
      if (op !== arc.op) {
        arc.op = op;
        arc.el.style.opacity = String(op);
      }
    }

    if (objChars < objTarget.length) {
      objAccum += dt * 46;
      const nextCount = Math.min(objTarget.length, Math.floor(objAccum));
      if (nextCount !== objChars) {
        objChars = nextCount;
        objTextEl.textContent = objTarget.slice(0, nextCount);
      }
    }

    if (warnTimer > 0) {
      warnTimer -= dt;
      if (warnTimer <= 0) warnEl.classList.remove('on');
    }
    if (msgTimer > 0) {
      msgTimer -= dt;
      if (msgTimer <= 0) msgEl.classList.remove('on');
    }

    for (let i = feedItems.length - 1; i >= 0; i--) {
      const f = feedItems[i];
      f.life -= dt;
      if (f.life <= 0) {
        f.el.remove();
        feedItems.splice(i, 1);
      } else if (f.life < 0.6 && !f.out) {
        f.out = true;
        f.el.classList.add('out');
      }
    }
  }

  function stepRadio(dt: number): void {
    if (!activeRadio) {
      if (!radioQueue.length) return;
      activeRadio = radioQueue.shift()!;
      radioChars = 0;
      radioAccum = 0;
      radioHold = activeRadio.secs;
      commsTextEl.textContent = '';
      commsEl.classList.add('on');
      ctx.events.emit('radio:line', { text: activeRadio.text });
    }
    const text = activeRadio.text;
    if (radioChars < text.length) {
      radioAccum += dt * 58;
      const next = Math.min(text.length, Math.floor(radioAccum));
      if (next !== radioChars) {
        radioChars = next;
        commsTextEl.textContent = text.slice(0, next);
      }
    } else {
      radioHold -= dt;
      if (radioHold <= 0) {
        activeRadio = null;
        if (!radioQueue.length) commsEl.classList.remove('on');
      }
    }
  }

  onResize();
  return api;
}

export { createHud as hM };
