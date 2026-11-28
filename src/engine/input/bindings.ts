/**
 * Keyboard & gamepad action bindings plus camera sensitivity constants.
 * 键盘与手柄按键映射及视角灵敏度配置。
 */

export const KEY_BINDINGS: Record<string, string> = {
  KeyW: 'forward',
  KeyS: 'back',
  KeyA: 'left',
  KeyD: 'right',
  Space: 'jump',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  KeyC: 'crouch',
  ControlLeft: 'crouch',
  ControlRight: 'crouch',
  KeyR: 'reload',
  KeyE: 'interact',
  KeyF: 'melee',
  KeyV: 'melee',
  Escape: 'pause',
  KeyP: 'pause',
  KeyQ: 'alt',
  Digit1: 'weapon1',
  Digit2: 'weapon2',
  Digit3: 'weapon3',
  Enter: 'fire',
  NumpadEnter: 'fire',
  ArrowLeft: 'turnL',
  ArrowRight: 'turnR',
  ArrowUp: 'turnU',
  ArrowDown: 'turnD',
  KeyJ: 'turnL',
  KeyL: 'turnR',
  KeyI: 'turnU',
  KeyK: 'turnD',
};

export const PAD_BINDINGS: Record<number, string> = {
  0: 'jump',
  1: 'crouch',
  2: 'reload',
  3: 'interact',
  5: 'melee',
  6: 'ads',
  7: 'fire',
  9: 'pause',
  10: 'sprint',
  11: 'melee',
};

export const ALWAYS_ACTIVE_ACTIONS: Record<string, number> = {
  pause: 1,
};

export const INPUT_SENS = {
  mouse: 0.0021,
  touch: 0.0052,
  keyTurn: 2.1,
  padTurn: 3,
  stickRadius: 58,
};
