/**
 * Virtual thumbstick & multi-touch button overlay DOM builder.
 * 移动端触屏虚拟摇杆与动作按钮浮层控制器。
 */

import { INPUT_SENS } from './bindings.js';

export interface TouchOverlay {
  root: HTMLDivElement;
  stick: HTMLElement;
  nub: HTMLElement;
  btn: Record<'fire' | 'ads' | 'reload' | 'jump' | 'interact' | 'pause', HTMLElement>;
}

export function mountTouchOverlay(
  container: HTMLElement,
  opts: {
    setSourceAction: (action: string, pressed: boolean) => void;
    addTouchLook: (dx: number, dy: number) => void;
    onTouchInput: () => void;
    onAdsToggle: (active: boolean) => void;
    onFireTouchStart: (touchId: number, x: number, y: number) => void;
    onFireTouchMove: (touchId: number, x: number, y: number) => void;
    onFireTouchEnd: (touches: TouchList) => boolean;
  }
): TouchOverlay {
  const root = document.createElement('div');
  root.className = 'touch';
  root.innerHTML =
    '<div class="t-stick"><i class="t-ring"></i><i class="t-nub"></i></div>' +
    '<button class="t-btn t-fire" data-a="fire" aria-label="Fire"><span>FIRE</span></button>' +
    '<button class="t-btn t-ads" data-a="ads" aria-label="Aim"><span>AIM</span></button>' +
    '<button class="t-btn t-reload" data-a="reload" aria-label="Reload"><span>RLD</span></button>' +
    '<button class="t-btn t-jump" data-a="jump" aria-label="Jump"><span>JUMP</span></button>' +
    '<button class="t-btn t-interact" data-a="interact" aria-label="Interact"><span>USE</span></button>' +
    '<button class="t-btn t-pause" data-a="pause" aria-label="Pause"><span>II</span></button>';
  container.appendChild(root);

  const q = (sel: string) => root.querySelector(sel) as HTMLElement;
  const overlay: TouchOverlay = {
    root,
    stick: q('.t-stick'),
    nub: q('.t-nub'),
    btn: {
      fire: q('.t-fire'),
      ads: q('.t-ads'),
      reload: q('.t-reload'),
      jump: q('.t-jump'),
      interact: q('.t-interact'),
      pause: q('.t-pause'),
    },
  };

  let adsToggled = false;

  for (const key of Object.keys(overlay.btn) as Array<keyof TouchOverlay['btn']>) {
    const btn = overlay.btn[key];
    btn.addEventListener(
      'touchstart',
      (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        opts.onTouchInput();
        const t = ev.changedTouches[0];
        if (key === 'ads') {
          adsToggled = !adsToggled;
          btn.classList.toggle('active', adsToggled);
          opts.onAdsToggle(adsToggled);
          return;
        }
        if (key === 'fire' && t) opts.onFireTouchStart(t.identifier, t.clientX, t.clientY);
        btn.classList.add('active');
        opts.setSourceAction(key, true);
      },
      { passive: false }
    );

    const onEnd = (ev: TouchEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (key === 'ads') return;
      if (key === 'fire' && !opts.onFireTouchEnd(ev.changedTouches)) return;
      btn.classList.remove('active');
      opts.setSourceAction(key, false);
    };

    btn.addEventListener('touchend', onEnd, { passive: false });
    btn.addEventListener('touchcancel', onEnd, { passive: false });
    btn.addEventListener(
      'touchmove',
      (ev) => {
        ev.preventDefault();
        if (key === 'fire') {
          for (const t of Array.from(ev.changedTouches)) {
            opts.onFireTouchMove(t.identifier, t.clientX, t.clientY);
          }
        }
      },
      { passive: false }
    );
    btn.addEventListener('contextmenu', (ev) => ev.preventDefault());
  }

  return overlay;
}

export const TOUCH_STICK_RADIUS = INPUT_SENS.stickRadius;
