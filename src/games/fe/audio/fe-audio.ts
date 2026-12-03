/**
 * Hybrid Sample + Reverb-Enhanced Procedural WebAudio Engine for LUMENWOOD · 萤林:
 *  - Automatically loads real recorded CC0 samples declared in `/audio/fe/manifest.json` (zero-404),
 *    seamlessly falling back to spatialized stereo forest reverb + refined procedural foley
 *  - Lush 2.4s stereo forest ConvolverNode reverb bus giving chimes, birds & voice waves ethereal Ori space
 *  - Adds `'dragonfly_buzz'` flutter, spatialized brook/wind/tree/dread beds, and multi-surface footsteps
 *
 * 萤林混合音频引擎（优先加载外部真实采样录音 + 2.4 秒立体声林间卷积混响 + 升级拟音合成）。
 */

import type { AudioLoopHandle, AudioModule, GameContext } from '../../../engine/core/types.js';
import { brookCenterX } from '../level/fe-terrain.js';

const PENTATONIC = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

export async function createFeAudio(ctx: GameContext): Promise<AudioModule> {
  let audioCtx: AudioContext | null = null;
  let master: GainNode | null = null;
  let reverbSend: GainNode | null = null;
  let whiteBuf: AudioBuffer | null = null;
  let pinkBuf: AudioBuffer | null = null;
  const loadedSamples = new Map<string, AudioBuffer>();
  let manifestLoaded = false;
  let ambStarted = false;

  let windGain: GainNode | null = null;
  let windFilter: BiquadFilterNode | null = null;
  let brookGain: GainNode | null = null;
  let treePadGain: GainNode | null = null;
  let dreadGain: GainNode | null = null;

  let volume = 0.78;
  let paused = false;
  let noteIdx = 0;

  const buildForestIR = (ac: AudioContext): AudioBuffer => {
    const sr = ac.sampleRate;
    const len = Math.floor(sr * 2.4);
    const ir = ac.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, 2.8) * (0.25 + 0.75 * Math.min(1, i / (sr * 0.045)));
        const raw = (Math.random() * 2 - 1) * env;
        lp = lp * 0.78 + raw * 0.22; // warm damped forest canopy tail
        data[i] = lp * 0.9;
      }
    }
    return ir;
  };

  const loadOptionalSamples = async (ac: AudioContext): Promise<void> => {
    if (manifestLoaded) return;
    manifestLoaded = true;
    try {
      const res = await fetch('/audio/fe/manifest.json');
      if (!res.ok) return;
      const json = (await res.json()) as { samples?: Record<string, string> };
      const entries = Object.entries(json.samples || {});
      for (const [key, file] of entries) {
        try {
          const r = await fetch(`/audio/fe/${file}`);
          if (!r.ok) continue;
          const arr = await r.arrayBuffer();
          const buf = await ac.decodeAudioData(arr);
          loadedSamples.set(key, buf);
        } catch {
          // Fallback silently to procedural synth if individual sample fails
        }
      }
    } catch {
      // Offline / non-HTTP environment fallback
    }
  };

  const ensureCtx = (): boolean => {
    if (audioCtx) return true;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return false;
    audioCtx = new Ctor();
    master = audioCtx.createGain();
    master.gain.value = paused ? 0 : volume;
    master.connect(audioCtx.destination);

    // Stereo forest reverb bus
    const convolver = audioCtx.createConvolver();
    convolver.buffer = buildForestIR(audioCtx);
    reverbSend = audioCtx.createGain();
    reverbSend.gain.value = 0.42;
    reverbSend.connect(convolver);
    convolver.connect(master);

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
    void loadOptionalSamples(audioCtx);
    return true;
  };

  const playSampleIfPresent = (name: string, gainScale: number, pitch = 1, wet = false): boolean => {
    if (!audioCtx || !master) return false;
    const buf = loadedSamples.get(name);
    if (!buf) return false;
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = pitch;
    const g = audioCtx.createGain();
    g.gain.value = 0.75 * gainScale;
    src.connect(g);
    g.connect(master);
    if (wet && reverbSend) g.connect(reverbSend);
    src.start();
    return true;
  };

  const startAmbience = (): void => {
    if (ambStarted || !audioCtx || !master || !pinkBuf || !whiteBuf) return;
    ambStarted = true;

    const windSrc = audioCtx.createBufferSource();
    windSrc.buffer = loadedSamples.get('wind') || pinkBuf;
    windSrc.loop = true;
    windFilter = audioCtx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 300;
    windFilter.Q.value = 0.8;
    windGain = audioCtx.createGain();
    windGain.gain.value = 0.08;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();

    const brookSrc = audioCtx.createBufferSource();
    brookSrc.buffer = loadedSamples.get('brook') || whiteBuf;
    brookSrc.loop = true;
    const brookBp1 = audioCtx.createBiquadFilter();
    brookBp1.type = 'bandpass';
    brookBp1.frequency.value = 880;
    brookBp1.Q.value = 1.35;
    const brookBp2 = audioCtx.createBiquadFilter();
    brookBp2.type = 'highpass';
    brookBp2.frequency.value = 380;
    brookGain = audioCtx.createGain();
    brookGain.gain.value = 0.02;
    brookSrc.connect(brookBp1);
    brookBp1.connect(brookBp2);
    brookBp2.connect(brookGain);
    brookGain.connect(master);
    brookSrc.start();

    treePadGain = audioCtx.createGain();
    treePadGain.gain.value = 0.014;
    treePadGain.connect(master);
    if (reverbSend) treePadGain.connect(reverbSend);
    for (const freq of [196.0, 293.66, 392.0]) {
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = audioCtx.createGain();
      g.gain.value = freq > 300 ? 0.16 : 0.32;
      osc.connect(g);
      g.connect(treePadGain);
      osc.start();
    }

    dreadGain = audioCtx.createGain();
    dreadGain.gain.value = 0.0001;
    dreadGain.connect(master);
    for (const freq of [64.0, 67.2]) {
      const osc = audioCtx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 145;
      const g = audioCtx.createGain();
      g.gain.value = 0.36;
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
    wet = false,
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
    if (wet && reverbSend) g.connect(reverbSend);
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
    wet = true,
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
    if (wet && reverbSend) g.connect(reverbSend);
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

      if (windFilter && windGain) {
        const gust = 0.5 + 0.5 * Math.sin(t * 0.65) * Math.cos(t * 0.27);
        windFilter.frequency.setTargetAtTime(210 + gust * 330, now, 0.25);
        windGain.gain.setTargetAtTime(0.055 + gust * 0.065, now, 0.25);
      }
      if (p) {
        if (brookGain) {
          const bx = brookCenterX(Math.max(-20, Math.min(18, p.z)));
          const dBrook = Math.hypot(p.x - bx, Math.max(0, p.z - 17, -20 - p.z));
          brookGain.gain.setTargetAtTime(0.014 + Math.max(0, 1 - dBrook / 18) * 0.16, now, 0.18);
        }
        if (treePadGain) {
          const dTree = Math.hypot(p.x, p.z + 32);
          const breath = 0.8 + 0.2 * Math.sin(t * 0.55);
          treePadGain.gain.setTargetAtTime((0.011 + Math.max(0, 1 - dTree / 34) * 0.052) * breath, now, 0.25);
        }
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
      const pitchOpt = typeof opts?.pitch === 'number' ? opts.pitch : 0.92 + Math.random() * 0.16;
      const wantsWet = name === 'sing' || name === 'echo' || name === 'bud_bloom' || name === 'bird_flush';
      if (playSampleIfPresent(name, gainScale, pitchOpt, wantsWet)) return;

      if (name === 'step_moss' || name === 'land_moss') {
        const heavy = name === 'land_moss' ? 1.55 : 1.0;
        const r = 0.85 + Math.random() * 0.3;
        playTone('sine', 92 * r, 44, 0.11 * heavy, 0.11 * heavy * gainScale, 0.008, 0, false);
        playNoiseBurst(0.11 * heavy, 1050 * r, 420, 1.3, 0.065 * heavy * gainScale, true, false);
      } else if (name === 'step_stone' || name === 'land_stone') {
        const heavy = name === 'land_stone' ? 1.45 : 1.0;
        const r = 0.88 + Math.random() * 0.25;
        playNoiseBurst(0.075 * heavy, 1850 * r, 720, 2.2, 0.11 * heavy * gainScale, false, true);
        playTone('triangle', 410 * r, 155, 0.065, 0.07 * heavy * gainScale, 0.004, 0, true);
      } else if (name === 'step_wood' || name === 'land_wood') {
        const heavy = name === 'land_wood' ? 1.5 : 1.0;
        const r = 0.88 + Math.random() * 0.24;
        playTone('triangle', 220 * r, 102, 0.12 * heavy, 0.13 * heavy * gainScale, 0.005, 0, true);
        playTone('sine', 118 * r, 60, 0.14 * heavy, 0.095 * heavy * gainScale, 0.005, 0, false);
        playNoiseBurst(0.08, 740 * r, 320, 1.6, 0.055 * heavy * gainScale, true, false);
      } else if (name === 'step_water' || name === 'splash' || name === 'land_water') {
        const heavy = name === 'land_water' ? 1.65 : name === 'splash' ? 1.15 : 1.0;
        const r = 0.85 + Math.random() * 0.3;
        playNoiseBurst(0.24 * heavy, 720 * r, 2350 * r, 1.5, 0.15 * heavy * gainScale, false, true);
        playNoiseBurst(0.18 * heavy, 2350 * r, 920, 2.2, 0.085 * heavy * gainScale, false, false);
        playTone('sine', 520 * r, 1180 * r, 0.09, 0.042 * heavy * gainScale, 0.01, 0.02, true);
        playTone('sine', 780 * r, 1520 * r, 0.08, 0.03 * heavy * gainScale, 0.01, 0.065, true);
      } else if (name === 'brush_foliage') {
        const r = 0.85 + Math.random() * 0.32;
        playNoiseBurst(0.22, 2500 * r, 1200 * r, 1.2, 0.08 * gainScale, false, false);
        if (opts?.glowing) {
          const chime = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)] * 2.0;
          playTone('sine', chime, chime * 1.015, 0.55, 0.026 * gainScale, 0.015, 0, true);
        }
      } else if (name === 'dragonfly_buzz') {
        // Delicate papery wing-flutter trill as brook dragonflies dart upward
        const r = 0.9 + Math.random() * 0.25;
        playNoiseBurst(0.18, 3400 * r, 2400 * r, 3.2, 0.048 * gainScale, false, true);
        playTone('triangle', 165 * r, 210 * r, 0.14, 0.024 * gainScale, 0.01, 0, false);
      } else if (name === 'bird_flush') {
        for (let f = 0; f < 3; f++) {
          playNoiseBurst(0.075, 420, 920, 1.6, 0.06 * gainScale, true, true);
        }
        playTone('sine', 1318, 1760, 0.16, 0.036 * gainScale, 0.01, 0.03, true);
        playTone('sine', 1568, 2093, 0.22, 0.03 * gainScale, 0.01, 0.14, true);
      } else if (name === 'bud_bloom') {
        const base = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)] * 1.5;
        playTone('sine', base, base * 1.25, 0.65, 0.03 * gainScale, 0.03, 0, true);
      } else if (name === 'sing') {
        const baseFreq = PENTATONIC[noteIdx % PENTATONIC.length];
        noteIdx++;
        playTone('sine', baseFreq, baseFreq * 1.012, 1.7, 0.135 * gainScale, 0.05, 0, true);
        playTone('triangle', baseFreq * 1.5, baseFreq * 1.515, 1.5, 0.05 * gainScale, 0.06, 0, true);
        playTone('sine', baseFreq * 2.0, baseFreq * 2.02, 1.4, 0.024 * gainScale, 0.07, 0, true);
      } else if (name === 'echo') {
        const pitch = Number(opts?.pitch) || 1.25;
        playTone('sine', 587.33 * pitch, 587.33 * pitch * 1.01, 1.35, 0.045 * gainScale, 0.04, 0, true);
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
