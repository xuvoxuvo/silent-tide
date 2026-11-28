/**
 * Unified input abstraction for keyboard + pointer-lock mouse, gamepad, and multi-touch virtual controls.
 * 统一输入层：键鼠（Pointer Lock / 自由拖拽降级）、手柄与触屏虚拟摇杆。
 */

import type { GameContext, InputMode, InputModule } from '../core/types.js';
import { ALWAYS_ACTIVE_ACTIONS, INPUT_SENS, KEY_BINDINGS, PAD_BINDINGS } from './bindings.js';
import { TOUCH_STICK_RADIUS, mountTouchOverlay, type TouchOverlay } from './touch-overlay.js';

type SourceKind = 'key' | 'mouse' | 'touch' | 'pad';

export function createInput(ctx: GameContext): InputModule {
  const domEl = (ctx.renderer && ctx.renderer.domElement) || (document.getElementById('view') as HTMLElement);
  const uiRoot = document.getElementById('ui') as HTMLElement;

  const held = new Set<string>();
  const justPressed = new Set<string>();
  const sources: Record<SourceKind, Set<string>> = {
    key: new Set(),
    mouse: new Set(),
    touch: new Set(),
    pad: new Set(),
  };

  let gameplayActive = false;
  let hadLockOnce = false;
  let lockRequestAt = 0;
  let lockFailures = 0;
  let mouseButtons = 0;
  const modeListeners: Array<(mode: InputMode) => void> = [];

  // Virtual touch state
  let overlay: TouchOverlay | null = null;
  let lastTouchMs = 0;
  let moveTouchId = -1;
  let stickOriginX = 0;
  let stickOriginY = 0;
  let stickX = 0;
  let stickY = 0;
  let lookTouchId = -1;
  let lookTouchX = 0;
  let lookTouchY = 0;
  let fireTouchId = -1;
  let fireTouchX = 0;
  let fireTouchY = 0;
  let touchAdsOn = false;

  // Fallback drag-look state
  let dragNormX = 0.5;
  let dragNormY = 0.5;
  let pointerInside = false;

  // Gamepad state
  let hasGamepadApi = typeof navigator !== 'undefined' && !!navigator.getGamepads;
  let padMoveX = 0;
  let padMoveY = 0;

  const api: InputModule = {
    move: { x: 0, y: 0 },
    look: { dx: 0, dy: 0 },
    fire: false,
    ads: false,
    sprint: false,
    crouch: false,
    locked: false,
    touch: false,
    gamepad: false,
    sensitivity: 1,
    invertY: false,
    mode: 'lock',

    down(action: string): boolean {
      return held.has(action) && (gameplayActive || ALWAYS_ACTIVE_ACTIONS[action] === 1);
    },

    pressed(action: string): boolean {
      return justPressed.has(action) && (gameplayActive || ALWAYS_ACTIVE_ACTIONS[action] === 1);
    },

    update,
    endFrame,
    requestLock,
    exitLock,

    setGameplay(active: boolean): void {
      active = !!active;
      if (active !== gameplayActive) {
        gameplayActive = active;
        if (!active) releaseAll();
        if (overlay) overlay.root.classList.toggle('on', active && api.touch);
      }
    },

    setPrompt(visible: boolean): void {
      if (overlay) overlay.btn.interact.classList.toggle('on', !!visible);
    },

    onModeChange(fn: (mode: InputMode) => void): void {
      modeListeners.push(fn);
    },

    describeMode(): string {
      if (api.mode === 'touch') return 'Touch controls active';
      if (api.mode === 'drag') {
        return 'Mouse capture unavailable \u2014 move the mouse to look, rest it at a screen edge to keep turning \xB7 click fires \xB7 arrows or IJKL also turn';
      }
      return api.locked ? 'Mouse captured \u2014 Esc releases it' : 'Click the view to capture the mouse';
    },
  };

  function setMode(mode: InputMode): void {
    if (api.mode === mode) return;
    api.mode = mode;
    for (const cb of modeListeners) {
      try {
        cb(mode);
      } catch (err) {
        console.error(err);
      }
    }
  }

  function setAction(src: SourceKind, action: string | null, isDown: boolean): void {
    if (!action) return;
    const bag = sources[src];
    if (isDown) {
      if (bag.has(action)) return;
      bag.add(action);
      if (!held.has(action)) {
        held.add(action);
        justPressed.add(action);
      }
    } else {
      if (!bag.delete(action)) return;
      if (!sources.key.has(action) && !sources.mouse.has(action) && !sources.touch.has(action) && !sources.pad.has(action)) {
        held.delete(action);
      }
    }
  }

  function clearMoveStick(): void {
    moveTouchId = -1;
    stickX = 0;
    stickY = 0;
    if (overlay) overlay.stick.classList.remove('on');
  }

  function releaseAll(): void {
    for (const src of Object.keys(sources) as SourceKind[]) sources[src].clear();
    held.clear();
    mouseButtons = 0;
    touchAdsOn = false;
    if (overlay) {
      overlay.btn.ads.classList.remove('active');
      clearMoveStick();
      lookTouchId = -1;
      fireTouchId = -1;
    }
  }

  addEventListener('keydown', (ev) => {
    const action = KEY_BINDINGS[ev.code];
    if (!action) return;
    const target = ev.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')
    ) {
      return;
    }
    if (
      target &&
      target.tagName === 'BUTTON' &&
      (ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'NumpadEnter')
    ) {
      return;
    }
    if (gameplayActive && (ev.code === 'Space' || ev.code.startsWith('Arrow') || ev.code === 'ControlLeft')) {
      ev.preventDefault();
    }
    if (!ev.repeat) setAction('key', action, true);
  });

  addEventListener('keyup', (ev) => {
    setAction('key', KEY_BINDINGS[ev.code], false);
  });

  addEventListener('blur', () => {
    releaseAll();
  });

  const mouseAction = (button: number): string | null =>
    button === 0 ? 'fire' : button === 2 ? 'ads' : button === 1 ? 'melee' : null;

  domEl.addEventListener('mousedown', (ev) => {
    if ((api.touch && performance.now() - lastTouchMs < 800) || !gameplayActive) return;
    if (!api.locked && api.mode === 'lock') {
      requestLock();
      ev.preventDefault();
      return;
    }
    mouseButtons |= 1 << ev.button;
    setAction('mouse', mouseAction(ev.button), true);
    ev.preventDefault();
  });

  addEventListener('mouseup', (ev) => {
    mouseButtons &= ~(1 << ev.button);
    setAction('mouse', mouseAction(ev.button), false);
  });

  addEventListener('contextmenu', (ev) => {
    if (ev.target === domEl || gameplayActive) ev.preventDefault();
  });

  addEventListener('mousemove', (ev) => {
    if (!gameplayActive) return;
    if (api.mode === 'drag') {
      dragNormX = ev.clientX / Math.max(1, innerWidth);
      dragNormY = ev.clientY / Math.max(1, innerHeight);
      pointerInside = true;
    }
    if (api.locked || api.mode === 'drag') {
      const mx = ev.movementX || 0;
      const my = ev.movementY || 0;
      if (Math.abs(mx) > 400 || Math.abs(my) > 400) return;
      api.look.dx += mx * INPUT_SENS.mouse * api.sensitivity;
      api.look.dy += my * INPUT_SENS.mouse * api.sensitivity * (api.invertY ? -1 : 1);
    }
  });

  document.addEventListener('pointerlockchange', () => {
    api.locked = document.pointerLockElement === domEl;
    if (api.locked) {
      hadLockOnce = true;
      lockRequestAt = 0;
      lockFailures = 0;
      if (!api.touch) setMode('lock');
    } else {
      sources.mouse.clear();
      held.delete('fire');
      held.delete('ads');
      for (const act of sources.key) held.add(act);
      mouseButtons = 0;
    }
    ctx.events.emit('input:lock', { locked: api.locked });
  });

  document.addEventListener('pointerlockerror', onLockError);
  document.addEventListener('mouseleave', () => {
    pointerInside = false;
  });

  function onLockError(): void {
    lockRequestAt = 0;
    if (!api.locked && !api.touch) {
      lockFailures++;
      if (!hadLockOnce) setMode('drag');
    }
  }

  function requestLock(): void {
    if (api.touch || api.locked) return;
    if (!domEl.requestPointerLock) {
      onLockError();
      return;
    }
    try {
      lockRequestAt = performance.now();
      const maybePromise = domEl.requestPointerLock() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => onLockError());
      }
    } catch {
      onLockError();
    }
    try {
      domEl.focus({ preventScroll: true });
    } catch {
      // Ignore focus error
    }
  }

  function exitLock(): void {
    try {
      if (document.pointerLockElement) document.exitPointerLock();
    } catch {
      // Ignore exit lock error
    }
  }

  function addTouchLook(dx: number, dy: number): void {
    api.look.dx += dx * INPUT_SENS.touch * api.sensitivity;
    api.look.dy += dy * INPUT_SENS.touch * api.sensitivity * (api.invertY ? -1 : 1);
  }

  function activateTouch(): void {
    if (api.touch) return;
    api.touch = true;
    exitLock();
    if (!overlay) {
      overlay = mountTouchOverlay(uiRoot, {
        setSourceAction: (act, down) => setAction('touch', act, down),
        addTouchLook,
        onTouchInput: () => {
          lastTouchMs = performance.now();
        },
        onAdsToggle: (active) => {
          touchAdsOn = active;
        },
        onFireTouchStart: (id, x, y) => {
          fireTouchId = id;
          fireTouchX = x;
          fireTouchY = y;
        },
        onFireTouchMove: (id, x, y) => {
          if (id === fireTouchId) {
            addTouchLook(x - fireTouchX, y - fireTouchY);
            fireTouchX = x;
            fireTouchY = y;
          }
        },
        onFireTouchEnd: (touches) => {
          let found = false;
          for (const t of Array.from(touches)) {
            if (t.identifier === fireTouchId) found = true;
          }
          if (!found) return false;
          fireTouchId = -1;
          return true;
        },
      });
    }
    overlay.root.classList.toggle('on', gameplayActive);
    document.documentElement.classList.add('is-touch');
    setMode('touch');
  }

  addEventListener(
    'touchstart',
    () => {
      lastTouchMs = performance.now();
      activateTouch();
    },
    { passive: true, capture: true }
  );

  domEl.addEventListener(
    'touchstart',
    (ev) => {
      ev.preventDefault();
      if (!gameplayActive) return;
      for (const t of Array.from(ev.changedTouches)) {
        if (t.clientX < innerWidth * 0.45 && moveTouchId < 0) {
          moveTouchId = t.identifier;
          stickOriginX = t.clientX;
          stickOriginY = t.clientY;
          stickX = 0;
          stickY = 0;
          if (overlay) {
            overlay.stick.style.transform = `translate3d(${stickOriginX}px,${stickOriginY}px,0)`;
            overlay.nub.style.transform = 'translate3d(0,0,0)';
            overlay.stick.classList.add('on');
          }
        } else if (lookTouchId < 0) {
          lookTouchId = t.identifier;
          lookTouchX = t.clientX;
          lookTouchY = t.clientY;
        }
      }
    },
    { passive: false }
  );

  domEl.addEventListener(
    'touchmove',
    (ev) => {
      ev.preventDefault();
      if (!gameplayActive) return;
      for (const t of Array.from(ev.changedTouches)) {
        if (t.identifier === moveTouchId) {
          let dx = t.clientX - stickOriginX;
          let dy = t.clientY - stickOriginY;
          const dist = Math.hypot(dx, dy);
          if (dist > TOUCH_STICK_RADIUS) {
            dx *= TOUCH_STICK_RADIUS / dist;
            dy *= TOUCH_STICK_RADIUS / dist;
          }
          stickX = dx / TOUCH_STICK_RADIUS;
          stickY = -dy / TOUCH_STICK_RADIUS;
          if (overlay) {
            overlay.nub.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0)`;
          }
        } else if (t.identifier === lookTouchId) {
          addTouchLook(t.clientX - lookTouchX, t.clientY - lookTouchY);
          lookTouchX = t.clientX;
          lookTouchY = t.clientY;
        }
      }
    },
    { passive: false }
  );

  const onTouchRelease = (ev: TouchEvent) => {
    for (const t of Array.from(ev.changedTouches)) {
      if (t.identifier === moveTouchId) clearMoveStick();
      else if (t.identifier === lookTouchId) lookTouchId = -1;
    }
  };
  domEl.addEventListener('touchend', onTouchRelease, { passive: false });
  domEl.addEventListener('touchcancel', onTouchRelease, { passive: false });

  const deadzone = (val: number): number => {
    const abs = Math.abs(val);
    return abs < 0.16 ? 0 : (Math.sign(val) * (abs - 0.16)) / 0.84;
  };

  function pollGamepad(dt: number): void {
    padMoveX = 0;
    padMoveY = 0;
    if (!hasGamepadApi) return;

    let pads: (Gamepad | null)[];
    try {
      pads = navigator.getGamepads();
    } catch {
      hasGamepadApi = false;
      return;
    }

    let pad: Gamepad | null = null;
    for (let i = 0; pads && i < pads.length; i++) {
      if (pads[i] && pads[i]!.connected && pads[i]!.mapping === 'standard') {
        pad = pads[i];
        break;
      }
    }
    if (!pad) {
      if (api.gamepad) {
        api.gamepad = false;
        sources.pad.clear();
      }
      return;
    }

    api.gamepad = true;
    padMoveX = deadzone(pad.axes[0] || 0);
    padMoveY = -deadzone(pad.axes[1] || 0);
    const rx = deadzone(pad.axes[2] || 0);
    const ry = deadzone(pad.axes[3] || 0);
    if (gameplayActive) {
      api.look.dx += rx * Math.abs(rx) * INPUT_SENS.padTurn * dt * api.sensitivity;
      api.look.dy += ry * Math.abs(ry) * INPUT_SENS.padTurn * 0.7 * dt * api.sensitivity * (api.invertY ? -1 : 1);
    }

    for (const idxStr of Object.keys(PAD_BINDINGS)) {
      const idx = Number(idxStr);
      const btn = pad.buttons[idx];
      setAction('pad', PAD_BINDINGS[idx], !!btn && (btn.pressed || btn.value > 0.4));
    }
  }

  function update(dt: number): void {
    pollGamepad(dt);
    if (lockRequestAt && performance.now() - lockRequestAt > 1200 && !api.locked) {
      onLockError();
    }
    if (api.mode === 'drag' && gameplayActive && pointerInside && !api.locked) {
      const edgeX = dragNormX < 0.12 ? -(0.12 - dragNormX) / 0.12 : dragNormX > 0.88 ? (dragNormX - 0.88) / 0.12 : 0;
      const edgeY = dragNormY < 0.1 ? -(0.1 - dragNormY) / 0.1 : dragNormY > 0.9 ? (dragNormY - 0.9) / 0.1 : 0;
      api.look.dx += edgeX * 2.4 * dt * api.sensitivity;
      api.look.dy += edgeY * 1.2 * dt * api.sensitivity * (api.invertY ? -1 : 1);
    }

    let moveX = 0;
    let moveY = 0;
    let sprinting = false;
    if (gameplayActive) {
      moveX = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      moveY = (held.has('forward') ? 1 : 0) - (held.has('back') ? 1 : 0);
      sprinting = held.has('sprint');
      if (moveTouchId >= 0) {
        moveX += stickX;
        moveY += stickY;
        if (Math.hypot(stickX, stickY) > 0.93 && stickY > 0.8) sprinting = true;
      }
      moveX += padMoveX;
      moveY += padMoveY;
      const mag = Math.hypot(moveX, moveY);
      if (mag > 1) {
        moveX /= mag;
        moveY /= mag;
      }
      const turnX = (held.has('turnR') ? 1 : 0) - (held.has('turnL') ? 1 : 0);
      const turnY = (held.has('turnD') ? 1 : 0) - (held.has('turnU') ? 1 : 0);
      if (turnX) api.look.dx += turnX * INPUT_SENS.keyTurn * dt;
      if (turnY) api.look.dy += turnY * INPUT_SENS.keyTurn * 0.6 * dt;
    }

    api.move.x = moveX;
    api.move.y = moveY;
    api.fire = gameplayActive && held.has('fire');
    api.ads = gameplayActive && (held.has('ads') || touchAdsOn);
    api.sprint = gameplayActive && sprinting;
    api.crouch = gameplayActive && held.has('crouch');
  }

  function endFrame(): void {
    justPressed.clear();
    api.look.dx = 0;
    api.look.dy = 0;
  }

  void mouseButtons;
  void lockFailures;
  return api;
}

export { createInput as v_ };
