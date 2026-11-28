/**
 * Graceful fallback stubs for showcase mode (?show=) or failed optional modules.
 * 模块降级桩：在展台模式或可选模块异常时提供空实现。
 */

import * as THREE from 'three';
import type {
  AudioModule,
  BackdropModule,
  EnemiesModule,
  FxModule,
  GroundModule,
  HudModule,
  MaterialsModule,
  WeaponModule,
} from './types.js';

export const noop = (): void => {};

export const STUBS = {
  ground: (): GroundModule => ({
    stub: true,
    update: noop,
    wetnessAt: () => 0.5,
    isPuddle: () => false,
  }),

  backdrop: (): BackdropModule => ({
    stub: true,
    update: noop,
  }),

  fx: (): FxModule => ({
    stub: true,
    update: noop,
    muzzleFlash: noop,
    tracer: noop,
    impact: noop,
    sparks: noop,
    smoke: noop,
    explosion: noop,
    debris: noop,
    shell: noop,
    decal: noop,
    dust: noop,
    clear: noop,
    splash: noop,
    addEmitter: () => ({ stop: noop, setPos: noop }),
  }),

  audio: (): AudioModule => {
    const loopStub = { setPos: noop, setGain: noop, setPitch: noop, stop: noop };
    return {
      stub: true,
      update: noop,
      resume: noop,
      play: noop,
      loop: () => loopStub,
      setIntensity: noop,
      setInterior: noop,
      setVolume: noop,
      setPaused: noop,
    };
  },

  weapon: (): WeaponModule => ({
    stub: true,
    update: noop,
    reset: noop,
    setVisible: noop,
    ammo: 30,
    magSize: 30,
    reserve: 120,
    state: 'idle',
    name: 'KR-7',
    ads: 0,
    spread: 0.01,
  }),

  enemies: (): EnemiesModule => ({
    stub: true,
    list: [],
    update: noop,
    spawn: () => null,
    raycast: () => null,
    aliveCount: () => 0,
    clear: noop,
    alert: noop,
  }),

  hud: (): HudModule => ({
    stub: true,
    update: noop,
    show: noop,
    setObjective: noop,
    message: noop,
    hitmarker: noop,
  }),

  mats: (): MaterialsModule => {
    const cache = new Map<string, THREE.MeshStandardMaterial>();
    return {
      stub: true,
      get(name: string) {
        let mat = cache.get(name);
        if (!mat) {
          mat = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.7 });
          cache.set(name, mat);
        }
        return mat;
      },
      emissive: (color = 0xffffff, intensity = 4) =>
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) }),
      names: [],
      decal: () => ({
        material: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }),
        aspect: 1,
      }),
      label: () => ({
        material: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }),
        aspect: 4,
      }),
      uniforms: { wet: { value: 1 } },
      update: noop,
    };
  },
};

export { noop as Wt, STUBS as dr };
