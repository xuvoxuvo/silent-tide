/**
 * Vein Breaker S1 mining HUD overlay (weapons, heat, O2, seismic threat, ore count) and 3-choice relic modal.
 * Supports live `i18n:change` runtime switching.
 * Vein Breaker 采矿叠层 HUD（三武器栏、热量条、晶窟氧气、地震威胁等级、矿石与遗物三选一弹窗，支持实时双语切换）。
 */

import type { GameContext } from '../../../engine/core/types.js';
import { getVbDict } from '../config/i18n.js';

export interface RelicOptionView {
  id: string;
  name: string;
  desc: string;
  stacks: number;
}

export interface MineHudState {
  visible: boolean;
  weaponIndex: number;
  weaponName: string;
  heat: number;
  overheated: boolean;
  ore: number;
  podCost: number;
  o2: number;
  insideCavern: boolean;
  threatName: string;
  threatPct: number;
  brokenBlocks: number;
  totalBlocks: number;
  beaconText: string;
  relicSummary: string;
}

export interface MineHudOverlay {
  update: (state: MineHudState) => void;
  showUpgradeChoices: (choices: RelicOptionView[], onPick: (id: string) => void) => void;
  hideUpgradeChoices: () => void;
  isUpgradeOpen: () => boolean;
  destroy: () => void;
}

export function createMineHudOverlay(ctx: GameContext): MineHudOverlay {
  const uiRoot = document.getElementById('ui') || document.body;
  const wrap = document.createElement('div');
  wrap.id = 'vb-hud';
  wrap.style.cssText =
    'position:absolute;inset:0;pointer-events:none;font-family:"IBM Plex Mono","PingFang SC","Microsoft YaHei",ui-monospace,monospace;color:#e8e4da;z-index:20;display:none';

  const d0 = getVbDict(ctx.i18n.locale).hud;

  wrap.innerHTML = `
    <div style="position:absolute;top:76px;left:18px;background:rgba(11,13,15,.78);border:1px solid rgba(232,228,218,.22);border-radius:8px;padding:10px 14px;min-width:256px;">
      <div style="display:flex;justify-content:space-between;font-size:11px;letter-spacing:.12em;color:#8d9aa3;text-transform:uppercase;">
        <span id="vb-threat-lbl">${d0.threatTitle}</span><b id="vb-threat-txt" style="color:#f59e0b;">${d0.threatNames[0]}</b>
      </div>
      <div style="height:4px;background:#1e242c;border-radius:2px;margin:5px 0 9px;overflow:hidden;">
        <i id="vb-threat-bar" style="display:block;height:100%;width:0%;background:#f59e0b;transition:width .2s;"></i>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:11px;letter-spacing:.12em;color:#8d9aa3;text-transform:uppercase;">
        <span id="vb-o2-lbl">${d0.o2Surface}</span><b id="vb-o2-txt" style="color:#22d3ee;">100%</b>
      </div>
      <div style="height:5px;background:#1e242c;border-radius:2px;margin:5px 0 8px;overflow:hidden;">
        <i id="vb-o2-bar" style="display:block;height:100%;width:100%;background:#22d3ee;transition:width .15s;"></i>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:12px;margin-top:4px;">
        <span><span id="vb-ore-lbl">${d0.oreLabel}</span> <b id="vb-ore" style="color:#fbbf24;">0</b> <span id="vb-pod-cost" style="color:#8d9aa3;font-size:11px;">${d0.podCost(15)}</span></span>
        <span><span id="vb-vein-lbl">${d0.veinLabel}</span> <b id="vb-broken" style="color:#67e8f9;">0</b></span>
      </div>
      <div id="vb-relics" style="font-size:11px;color:#93c5fd;margin-top:6px;">${d0.relicNone}</div>
      <div id="vb-beacon" style="font-size:11px;color:#fcd34d;margin-top:4px;"></div>
    </div>

    <div style="position:absolute;bottom:22px;right:24px;background:rgba(11,13,15,.76);border:1px solid rgba(232,228,218,.24);border-radius:8px;padding:10px 14px;min-width:290px;">
      <div style="display:flex;gap:6px;margin-bottom:8px;font-size:11px;">
        <span data-w="0" style="padding:3px 7px;border-radius:4px;border:1px solid #334155;">${d0.weaponTabs[0]}</span>
        <span data-w="1" style="padding:3px 7px;border-radius:4px;border:1px solid #334155;">${d0.weaponTabs[1]}</span>
        <span data-w="2" style="padding:3px 7px;border-radius:4px;border:1px solid #334155;">${d0.weaponTabs[2]}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:11px;color:#8d9aa3;">
        <span id="vb-w-name">${d0.weaponNames[0]}</span>
        <b id="vb-heat-txt" style="color:#ffb347;">${d0.heatFmt(0)}</b>
      </div>
      <div style="height:6px;background:#1e242c;border-radius:3px;margin-top:5px;overflow:hidden;">
        <i id="vb-heat-bar" style="display:block;height:100%;width:0%;background:#ffb347;transition:width .08s;"></i>
      </div>
    </div>

    <div id="vb-upgrade-modal" style="display:none;position:absolute;inset:0;background:rgba(5,8,12,.82);pointer-events:auto;align-items:center;justify-content:center;">
      <div style="background:#121821;border:1px solid #38bdf8;border-radius:12px;padding:24px;max-width:740px;width:90%;box-shadow:0 16px 40px rgba(0,0,0,.6);">
        <div id="vb-pod-kicker" style="font-size:11px;letter-spacing:.16em;color:#f59e0b;text-transform:uppercase;">${d0.podModalKicker}</div>
        <h2 id="vb-pod-title" style="margin:6px 0 16px;font-size:22px;color:#fff;">${d0.podModalTitle}</h2>
        <div id="vb-upgrade-cards" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;"></div>
      </div>
    </div>
  `;

  uiRoot.appendChild(wrap);
  const styleFix = document.createElement('style');
  styleFix.textContent = '.h-relays, .h-ammo { display: none !important; }';
  wrap.appendChild(styleFix);

  const threatLbl = wrap.querySelector('#vb-threat-lbl') as HTMLElement;
  const threatTxt = wrap.querySelector('#vb-threat-txt') as HTMLElement;
  const threatBar = wrap.querySelector('#vb-threat-bar') as HTMLElement;
  const o2Lbl = wrap.querySelector('#vb-o2-lbl') as HTMLElement;
  const o2Txt = wrap.querySelector('#vb-o2-txt') as HTMLElement;
  const o2Bar = wrap.querySelector('#vb-o2-bar') as HTMLElement;
  const oreLbl = wrap.querySelector('#vb-ore-lbl') as HTMLElement;
  const oreEl = wrap.querySelector('#vb-ore') as HTMLElement;
  const podCostEl = wrap.querySelector('#vb-pod-cost') as HTMLElement;
  const veinLbl = wrap.querySelector('#vb-vein-lbl') as HTMLElement;
  const brokenEl = wrap.querySelector('#vb-broken') as HTMLElement;
  const relicsEl = wrap.querySelector('#vb-relics') as HTMLElement;
  const beaconEl = wrap.querySelector('#vb-beacon') as HTMLElement;
  const wNameEl = wrap.querySelector('#vb-w-name') as HTMLElement;
  const heatTxt = wrap.querySelector('#vb-heat-txt') as HTMLElement;
  const heatBar = wrap.querySelector('#vb-heat-bar') as HTMLElement;
  const slotEls = Array.from(wrap.querySelectorAll('[data-w]')) as HTMLElement[];
  const modal = wrap.querySelector('#vb-upgrade-modal') as HTMLElement;
  const podKicker = wrap.querySelector('#vb-pod-kicker') as HTMLElement;
  const podTitle = wrap.querySelector('#vb-pod-title') as HTMLElement;
  const cardsEl = wrap.querySelector('#vb-upgrade-cards') as HTMLElement;

  let upgradeOpen = false;

  function applyLocale(): void {
    const hd = getVbDict(ctx.i18n.locale).hud;
    threatLbl.textContent = hd.threatTitle;
    oreLbl.textContent = hd.oreLabel;
    veinLbl.textContent = hd.veinLabel;
    podKicker.textContent = hd.podModalKicker;
    podTitle.textContent = hd.podModalTitle;
    for (let i = 0; i < slotEls.length; i++) {
      slotEls[i].textContent = hd.weaponTabs[i] || slotEls[i].textContent;
    }
  }
  ctx.events.on('i18n:change', applyLocale);

  function update(st: MineHudState): void {
    wrap.style.display = st.visible ? 'block' : 'none';
    if (!st.visible) return;
    const hd = getVbDict(ctx.i18n.locale).hud;

    threatTxt.textContent = st.threatName;
    threatBar.style.width = `${Math.round(Math.min(1, st.threatPct) * 100)}%`;

    o2Lbl.textContent = st.insideCavern ? hd.o2Cavern : hd.o2Surface;
    o2Txt.textContent = `${Math.round(st.o2)}%`;
    o2Txt.style.color = st.o2 < 30 ? '#fb7185' : st.insideCavern ? '#fcd34d' : '#22d3ee';
    o2Bar.style.width = `${Math.max(0, Math.min(100, st.o2))}%`;
    o2Bar.style.background = st.o2 < 30 ? '#fb7185' : st.insideCavern ? '#f59e0b' : '#22d3ee';

    oreEl.textContent = String(st.ore);
    podCostEl.textContent = hd.podCost(st.podCost);
    brokenEl.textContent = `${st.brokenBlocks}/${st.totalBlocks}`;
    relicsEl.textContent = st.relicSummary || hd.relicNone;
    beaconEl.textContent = st.beaconText;

    wNameEl.textContent = hd.weaponNames[st.weaponIndex] || st.weaponName;
    const heatPct = Math.round(st.heat * 100);
    heatTxt.textContent = st.overheated ? hd.overheatFmt(heatPct) : hd.heatFmt(heatPct);
    heatTxt.style.color = st.overheated ? '#fb7185' : '#ffb347';
    heatBar.style.width = `${heatPct}%`;
    heatBar.style.background = st.overheated ? '#fb7185' : st.heat > 0.6 ? '#f59e0b' : '#38bdf8';

    for (let i = 0; i < slotEls.length; i++) {
      const active = i === st.weaponIndex;
      slotEls[i].style.borderColor = active ? '#ffb347' : '#334155';
      slotEls[i].style.background = active ? 'rgba(255,179,71,0.18)' : 'transparent';
      slotEls[i].style.color = active ? '#fff' : '#8d9aa3';
    }
  }

  function showUpgradeChoices(choices: RelicOptionView[], onPick: (id: string) => void): void {
    const hd = getVbDict(ctx.i18n.locale).hud;
    const stackLabel = ctx.i18n.locale === 'zh-CN' ? '当前层数' : 'Stacks';
    upgradeOpen = true;
    modal.style.display = 'flex';
    cardsEl.innerHTML = '';
    choices.forEach((c, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.relic = c.id;
      btn.style.cssText =
        'text-align:left;background:#161e29;border:1px solid #39506b;border-radius:10px;padding:14px;color:#e4ebf5;cursor:pointer;font-family:inherit;';
      btn.innerHTML = `
        <div style="font-size:11px;color:#38bdf8;margin-bottom:4px;">${hd.stacksFmt(idx + 1)} ${stackLabel}: ${c.stacks}</div>
        <div style="font-size:15px;font-weight:700;color:#fff;margin-bottom:6px;">${c.name}</div>
        <div style="font-size:12px;color:#93a4bc;line-height:1.45;">${c.desc}</div>
      `;
      btn.addEventListener('click', () => {
        hideUpgradeChoices();
        onPick(c.id);
      });
      cardsEl.appendChild(btn);
    });
  }

  function hideUpgradeChoices(): void {
    upgradeOpen = false;
    modal.style.display = 'none';
  }

  return {
    update,
    showUpgradeChoices,
    hideUpgradeChoices,
    isUpgradeOpen: () => upgradeOpen,
    destroy: () => wrap.remove(),
  };
}
