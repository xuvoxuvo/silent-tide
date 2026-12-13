/**
 * Great Fish 6.0-Second Breath / Heartbeat Cycle & 「沉息 · 听鱼 (Pulse)」 Sensory Mode.
 *  - Holding Right Click or Q dims ambient clutter into deep indigo silver-vein vision
 *  - Fires a deep resonant low-frequency heartbeat (`lub... dub...`) every 6.0 seconds
 *  - Reveals hidden `pulseVein` ECS meshes (e.g. Chapter 1 village hidden silver-blue veins)
 *
 * 大地巨鱼 6 秒心跳节拍与「沉息·听鱼」感官系统：驱动隐形鱼脉显形与低频心跳声景。
 */

import * as THREE from 'three';
import type { GameContext } from '../../../engine/core/types.js';
import type { FishEcsWorld } from '../core/ecs.js';
import type { FishEventBus } from '../core/events.js';

export interface BreathSystemHandle {
  readonly active: boolean;
  readonly intensity: number;
  readonly breathPhase: number;
  readonly beatFlash: number;
  setActive(active: boolean): void;
  update(dt: number, elapsed: number): void;
}

export function createBreathSystem(
  ctx: GameContext,
  ecs: FishEcsWorld,
  bus: FishEventBus,
): BreathSystemHandle {
  const veinQuery = ecs.with('pulseVein');

  let active = false;
  let intensity = 0;
  let breathTimer = 0;
  let beatIndex = 0;
  let beatFlash = 0;
  const BREATH_PERIOD = 6.0;

  let audioCtx: AudioContext | null = null;
  function playHeartbeatSound(volume = 0.28): void {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});

      const now = audioCtx.currentTime;
      // Double-thump low-frequency whale/fish heartbeat: lub (64Hz->36Hz) + dub (54Hz->32Hz)
      const thump = (offset: number, startHz: number, endHz: number, gainPeak: number) => {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(startHz, now + offset);
        osc.frequency.exponentialRampToValueAtTime(endHz, now + offset + 0.32);
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(gainPeak * volume, now + offset + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.45);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.48);
      };

      thump(0, 68, 34, 1.0);
      thump(0.28, 56, 30, 0.72);
    } catch {
      // Ignore in headless/noaudio environments
    }
  }

  return {
    get active() {
      return active;
    },
    get intensity() {
      return intensity;
    },
    get breathPhase() {
      return (breathTimer % BREATH_PERIOD) / BREATH_PERIOD;
    },
    get beatFlash() {
      return beatFlash;
    },

    setActive(next: boolean): void {
      if (active === next) return;
      active = next;
      bus.emit('pulse:change', { active });
      if (active) {
        beatFlash = 1.0;
        if (!ctx.params?.noaudio) playHeartbeatSound(0.34);
      }
    },

    update(dt: number, elapsed: number): void {
      breathTimer += dt;
      const prevBeat = beatIndex;
      const curBeat = Math.floor(breathTimer / BREATH_PERIOD);
      if (curBeat > prevBeat) {
        beatIndex = curBeat;
        beatFlash = 1.0;
        bus.emit('breath:beat', { phase: 0, beatIndex });
        if (active && !ctx.params?.noaudio) {
          playHeartbeatSound(0.26);
        }
      }

      beatFlash = Math.max(0, beatFlash - dt * 0.85);
      const target = active ? 1 : 0;
      intensity += (target - intensity) * Math.min(1, dt * 5.5);

      // Update hidden pulse-vein meshes in ECS
      for (const ent of veinQuery) {
        const pv = ent.pulseVein;
        const mat = pv.mesh.material as THREE.MeshBasicMaterial | THREE.ShaderMaterial;
        const wave = 0.7 + 0.3 * Math.sin(elapsed * 3.1 + pv.phaseOffset);
        const vis = intensity * (0.68 + 0.32 * beatFlash) * wave;
        pv.mesh.visible = vis > 0.02;
        if ('opacity' in mat && typeof mat.opacity === 'number') {
          mat.opacity = Math.min(1, vis * pv.baseOpacity);
        }
      }

      // Subtle post-process visual shift while holding Pulse (desaturate ambient, heighten mystery)
      if (ctx.render?.post) {
        ctx.render.post.saturation = 1.12 - intensity * 0.42;
      }
    },
  };
}
