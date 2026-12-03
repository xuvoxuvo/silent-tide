/**
 * Rich procedural WebAudio living forest soundscape & tactile foley engine for LUMENWOOD · 萤林:
 *  - Continuous spatialized ambient beds: Nordic night wind gusts, brook babble (proximity-scaled),
 *    Spirit Tree ethereal harmonic pad (proximity-scaled), and Silent Ones dread drone
 *  - Surface-aware footsteps & landings: moss, wet stone, hollow log wood, brook water splash + bubbles
 *  - Foliage brush rustle + glowing dewdrop shimmer, perched bird wing-flaps & trill, bud bloom,
 *    and resonant singing voice + cascading pentatonic totem/arch echoes
 *
 * 萤林全程序化 WebAudio 活森林声景与触感音效引擎。
 */

import type { AudioLoopHandle, AudioModule, GameContext } from '../../../engine/core/types.js';
import { brookCenterX } from '../level/fe-terrain.js';

const PENTATONIC = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

export async function createFeAudio(ctx: GameContext): Promise<AudioModule> {
  let audioCtx: AudioContext | null = null;
  let master: GainNode | null = null;
  let whiteBuf: AudioBuffer | null = null;
  let pinkBuf: AudioBuffer | null = null;
  let ambStarted = false;

  // Dynamic ambient bed gain nodes modulated smoothly every frame
  let windGain: GainNode | null = null;
  let windFilter: BiquadFilterNode | null = null;
  let brookGain: GainNode | null = null;
  let treePadGain: GainNode | null = null;
  let dreadGain: GainNode | null = null;

  let volume = 0.78;
  let paused = false;
  let noteIdx = 0;

  const ensureCtx = (): boolean => {
    if (audioCtx) return true;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return false;
    audioCtx = new Ctor();
    master = audioCtx.createGain();
    master.gain.value = paused ? 0 : volume;
    master.connect(audioCtx.destination);

    // Pre-bake 3s loopable white & pink noise buffers for wind, brook, moss & foliage rustle
    const sr = audioCtx.sampleRate;
    const len = sr * 3;
    whiteBuf = audioCtx.createBuffer(1, len, sr);
    pinkBuf = audioCtx.createBuffer(1, len, sr);
    const wData = whiteBuf.getChannelData(0);
    const pData = pinkBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      wData[i] = w;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.95 * b2 + w * 0.048;
      pData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.018) * 1.4));
    }
    return true;
  };

  const startAmbience = (): void => {
    if (ambStarted || !audioCtx || !master || !pinkBuf || !whiteBuf) return;
    ambStarted = true;

    // 1. Nordic night wind gust bed
    const windSrc = audioCtx.createBufferSource();
    windSrc.buffer = pinkBuf;
    windSrc.loop = true;
    windFilter = audioCtx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 320;
    windFilter.Q.value = 0.85;
    windGain = audioCtx.createGain();
    windGain.gain.value = 0.085;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();

    // 2. Spatialized brook water stream murmur
    const brookSrc = audioCtx.createBufferSource();
    brookSrc.buffer = whiteBuf;
    brookSrc.loop = true;
    const brookBp1 = audioCtx.createBiquadFilter();
    brookBp1.type = 'bandpass';
    brookBp1.frequency.value = 920;
    brookBp1.Q.value = 1.4;
    const brookBp2 = audioCtx.createBiquadFilter();
    brookBp2.type = 'highpass';
    brookBp2.frequency.value = 420;
    brookGain = audioCtx.createGain();
    brookGain.gain.value = 0.02;
    brookSrc.connect(brookBp1);
    brookBp1.connect(brookBp2);
    brookBp2.connect(brookGain);
    brookGain.connect(master);
    brookSrc.start();

    // 3. Soft Spirit Tree ethereal harmonic pad (G3 + D4)
    treePadGain = audioCtx.createGain();
    treePadGain.gain.value = 0.015;
    treePadGain.connect(master);
    for (const freq of [196.0, 293.66, 392.0]) {
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = audioCtx.createGain();
      g.gain.value = freq > 300 ? 0.18 : 0.35;
      osc.connect(g);
      g.connect(treePadGain);
      osc.start();
    }

    // 4. Silent Ones ominous sub-harmonic beating hum
    dreadGain = audioCtx.createGain();
    dreadGain.gain.value = 0.0001;
    dreadGain.connect(master);
    for (const freq of [64.0, 67.2]) {
      const osc = audioCtx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 150;
      const g = audioCtx.createGain();
      g.gain.value = 0.38;
      osc.connect(lp);
      lp.connect(g);
      g.connect(dreadGain);
      osc.start();
    }
  };

  const playNoiseBurst = (
    dur: number,
    freqStart: number,
    freqEnd: number,
    q: number,
    peakGain: number,
    usePink = true,
  ): void => {
    if (!audioCtx || !master || !whiteBuf || !pinkBuf) return;
    const now = audioCtx.currentTime;
    const src = audioCtx.createBufferSource();
    src.buffer = usePink ? pinkBuf : whiteBuf;
    const offset = Math.random() * 1.8;
    const filt = audioCtx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(freqStart, now);
    filt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    filt.Q.value = q;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peakGain, now + Math.min(0.025, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(master);
    src.start(now, offset, dur + 0.03);
  };

  const playTone = (
    type: OscillatorType,
    f0: number,
    f1: number,
    dur: number,
    peakGain: number,
    attack = 0.015,
    delay = 0,
  ): void => {
    if (!audioCtx || !master) return;
    const t0 = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peakGain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  };

  const noopHandle: AudioLoopHandle = {
    setPos() {},
    setGain() {},
    setPitch() {},
    stop() {},
  };

  return {
    silent: false,

    update(_dt: number) {
      if (!ambStarted || !audioCtx || paused) return;
      const t = ctx.time?.t || 0;
      const p = ctx.player?.pos;
      const now = audioCtx.currentTime;

      // Dynamic wind gust sweep synced with shader gust frequency
      if (windFilter && windGain) {
        const gust = 0.5 + 0.5 * Math.sin(t * 0.65) * Math.cos(t * 0.27);
        windFilter.frequency.setTargetAtTime(220 + gust * 340, now, 0.25);
        windGain.gain.setTargetAtTime(0.055 + gust * 0.065, now, 0.25);
      }

      if (p) {
        // Brook babble swells smoothly near the winding stream
        if (brookGain) {
          const bx = brookCenterX(Math.max(-20, Math.min(18, p.z)));
          const dBrook = Math.hypot(p.x - bx, Math.max(0, p.z - 17, -20 - p.z));
          const bLevel = 0.015 + Math.max(0, 1 - dBrook / 18) * 0.165;
          brookGain.gain.setTargetAtTime(bLevel, now, 0.18);
        }

        // Spirit Tree ethereal pad warms up as player approaches (-32)
        if (treePadGain) {
          const dTree = Math.hypot(p.x, p.z + 32);
          const breath = 0.8 + 0.2 * Math.sin(t * 0.55);
          const padLevel = (0.012 + Math.max(0, 1 - dTree / 34) * 0.055) * breath;
          treePadGain.gain.setTargetAtTime(padLevel, now, 0.25);
        }

        // Silent Ones dread hum rises inside 16m of watchpost
        if (dreadGain) {
          const dSilent = Math.hypot(p.x + 13.5, p.z + 7.2);
          const dread = Math.max(0, 1 - dSilent / 16);
          dreadGain.gain.setTargetAtTime(0.0001 + dread * dread * 0.085, now, 0.22);
        }
      }
    },

    resume() {
      if (!ensureCtx() || !audioCtx) return;
      if (audioCtx.state === 'suspended') void audioCtx.resume().catch(() => {});
      startAmbience();
    },

    play(name: string, opts?: Record<string, any>) {
      if (paused) return;
      if (!ensureCtx() || !audioCtx || !master) return;
      if (audioCtx.state === 'suspended') void audioCtx.resume().catch(() => {});
      startAmbience();

      const gainScale = typeof opts?.gain === 'number' ? opts.gain : 1;

      if (name === 'step_moss' || name === 'land_moss') {
        const heavy = name === 'land_moss' ? 1.55 : 1.0;
        const r = 0.85 + Math.random() * 0.3;
        playTone('sine', 96 * r, 46, 0.11 * heavy, 0.11 * heavy * gainScale, 0.008);
        playNoiseBurst(0.11 * heavy, 1100 * r, 450, 1.3, 0.065 * heavy * gainScale, true);
      } else if (name === 'step_stone' || name === 'land_stone') {
        const heavy = name === 'land_stone' ? 1.45 : 1.0;
        const r = 0.88 + Math.random() * 0.25;
        playNoiseBurst(0.075 * heavy, 1850 * r, 720, 2.2, 0.11 * heavy * gainScale, false);
        playTone('triangle', 420 * r, 160, 0.065, 0.075 * heavy * gainScale, 0.004);
      } else if (name === 'step_wood' || name === 'land_wood') {
        const heavy = name === 'land_wood' ? 1.5 : 1.0;
        const r = 0.88 + Math.random() * 0.24;
        playTone('triangle', 225 * r, 105, 0.12 * heavy, 0.14 * heavy * gainScale, 0.005);
        playTone('sine', 120 * r, 62, 0.14 * heavy, 0.10 * heavy * gainScale, 0.005);
        playNoiseBurst(0.08, 760 * r, 320, 1.6, 0.06 * heavy * gainScale, true);
      } else if (name === 'step_water' || name === 'splash' || name === 'land_water') {
        const heavy = name === 'land_water' ? 1.65 : name === 'splash' ? 1.15 : 1.0;
        const r = 0.85 + Math.random() * 0.3;
        playNoiseBurst(0.24 * heavy, 720 * r, 2400 * r, 1.5, 0.16 * heavy * gainScale, false);
        playNoiseBurst(0.18 * heavy, 2400 * r, 950, 2.2, 0.09 * heavy * gainScale, false);
        // Sparkling water bubble droplets
        playTone('sine', 520 * r, 1180 * r, 0.09, 0.045 * heavy * gainScale, 0.01, 0.02);
        playTone('sine', 780 * r, 1520 * r, 0.08, 0.032 * heavy * gainScale, 0.01, 0.065);
      } else if (name === 'brush_foliage') {
        const r = 0.85 + Math.random() * 0.32;
        playNoiseBurst(0.22, 2600 * r, 1250 * r, 1.2, 0.085 * gainScale, false);
        if (opts?.glowing) {
          // Subtle glowing dewdrop bell shimmer when brushing bioluminescent flora
          const chime = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)] * 2.0;
          playTone('sine', chime, chime * 1.02, 0.42, 0.028 * gainScale, 0.012);
        }
      } else if (name === 'bird_flush') {
        // Rapid soft wing-flaps + delicate two-note Nordic spirit bird trill
        for (let f = 0; f < 3; f++) {
          playNoiseBurst(0.075, 420, 920, 1.6, 0.065 * gainScale, true);
        }
        playTone('sine', 1318, 1760, 0.14, 0.038 * gainScale, 0.01, 0.03);
        playTone('sine', 1568, 2093, 0.18, 0.032 * gainScale, 0.01, 0.14);
      } else if (name === 'bud_bloom') {
        const base = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)] * 1.5;
        playTone('sine', base, base * 1.25, 0.55, 0.032 * gainScale, 0.03);
      } else if (name === 'sing') {
        const baseFreq = PENTATONIC[noteIdx % PENTATONIC.length];
        noteIdx++;
        playTone('sine', baseFreq, baseFreq * 1.012, 1.55, 0.15 * gainScale, 0.05);
        playTone('triangle', baseFreq * 1.5, baseFreq * 1.515, 1.35, 0.06 * gainScale, 0.06);
        playTone('sine', baseFreq * 2.0, baseFreq * 2.02, 1.25, 0.028 * gainScale, 0.07);
      } else if (name === 'echo') {
        const pitch = Number(opts?.pitch) || 1.25;
        playTone('sine', 587.33 * pitch, 587.33 * pitch * 1.01, 1.15, 0.048 * gainScale, 0.04);
      }
    },

    loop(): AudioLoopHandle {
      return noopHandle;
    },
    setIntensity() {},
    setInterior() {},
    setVolume(v: number) {
      volume = Math.max(0, Math.min(1, v));
      if (master) master.gain.value = paused ? 0 : volume;
    },
    setPaused(p: boolean) {
      paused = p;
      if (master) master.gain.value = paused ? 0 : volume;
    },
  };
}
