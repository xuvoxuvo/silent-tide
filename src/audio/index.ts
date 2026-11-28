/**
 * Time-sliced progressive WebAudio synthesis queue, 5-bus mixer, dual convolver IRs & spatial event routing.
 * WebAudio 声景运行时：分帧渐进离线合成队列、5 总线混音、双卷积混响、空间声源与动态音乐系统。
 */

import type { AudioLoopHandle, AudioModule, GameContext } from '../core/types.js';
import { Pv, type RenderedPcm, pi } from './dsp-core.js';
import { Go, a_, i_, r_ } from './assets/saltline-music.js';

const IMPACT_BY_SURFACE: Record<string, string> = {
  metal: 'impact_metal',
  concrete: 'impact_concrete',
  wood: 'impact_wood',
  water: 'impact_water',
  glass: 'impact_glass',
  dirt: 'impact_concrete',
  rubber: 'impact_wood',
};

const STEP_BY_SURFACE: Record<string, string> = {
  metal: 'step_metal',
  water: 'step_water',
  concrete: 'step_concrete',
  wood: 'step_concrete',
  dirt: 'step_concrete',
  glass: 'step_concrete',
  rubber: 'step_concrete',
};

const ASYNC_DEFERRED_SOUNDS = new Set([
  'thunder',
  'foghorn',
  'objective',
  'objective_all',
  'complete',
  'death',
  'explosion',
  'rifle_tail_in',
  'gull_die',
  'hound_die',
  'relay_cut',
  'container_bang',
  'ear_ring',
]);

const SYNTH_PRIORITY_ORDER = [
  'ir_outdoor',
  'ir_shed',
  'rain',
  'whiz',
  'reload_magout',
  'reload_magin',
  'reload_bolt',
  'shell_bounce',
  'impact_concrete',
  'impact_metal',
  'land',
  'jump',
  'hurt',
  'music_drone',
  'wind',
  'music_motif',
  'impact_enemy',
  'impact_wood',
  'impact_water',
  'impact_glass',
  'ricochet',
  'gull_rotor',
  'hound_servo',
  'alert',
  'telegraph',
  'gull_fire',
  'hound_fire',
  'hound_step',
  'ui_click',
  'ui_hover',
  'sea',
  'rain_interior',
  'relay_hum',
  'gull_die',
  'hound_die',
  'explosion',
  'ear_ring',
  'death',
  'music_ost',
  'music_perc',
  'music_brass',
  'relay_cut',
  'objective',
  'thunder',
  'objective_all',
  'complete',
  'gull_cry',
  'halyard',
  'foghorn',
  'container_bang',
];

const MUSIC_LAYER_NAMES = ['music_drone', 'music_ost', 'music_perc', 'music_brass', 'music_motif'] as const;

type Vec3Like = { x?: number; y?: number; z?: number } | [number, number, number];

interface VoiceSlot {
  g: GainNode;
  pan: PannerNode | null;
  src: AudioBufferSourceNode | null;
  end: number;
  start: number;
  name: string;
  pri: number;
}

interface InternalLoopHandle extends AudioLoopHandle {
  name: string;
  alive: boolean;
  d: number;
  vT: number;
  vC: number;
  px: number;
  py: number;
  pz: number;
  gT: number;
  gC: number;
  pT: number;
  pC: number;
  src: AudioBufferSourceNode | null;
  g: GainNode;
  pan: PannerNode | null;
  rate: number;
}

interface MusicLayerSlot {
  g: GainNode;
  s: AudioBufferSourceNode;
  c: number;
}

interface TrackedEnemyAudio {
  h: AudioLoopHandle | null;
  type: 'hound' | 'gull';
  lx: number;
  ly: number;
  lz: number;
  sp: number;
  d: number;
  tune: number;
}

interface RelayLoopEntry {
  id: string | number | undefined;
  index: number;
  pos: { x: number; y: number; z: number };
  h: AudioLoopHandle;
}

interface QueuedSynthJob {
  name: string;
  v: number;
  k: string;
  steps: { step(): RenderedPcm | null } | null;
}

function createSilentAudio(): AudioModule {
  const noop = (): void => {};
  const loopStub: AudioLoopHandle = {
    setPos: noop,
    setGain: noop,
    setPitch: noop,
    stop: noop,
  };
  return {
    silent: true,
    update: noop,
    resume: noop,
    play: noop,
    loop: () => loopStub,
    setIntensity: noop,
    setInterior: noop,
    setVolume: noop,
    setPaused: noop,
    debug: () => ({ state: 'none' }),
    names: Object.keys(Go),
    ready: Promise.resolve(),
  };
}

export async function c_(ctx: GameContext): Promise<AudioModule> {
  const win = typeof window !== 'undefined' ? (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }) : null;
  const AudioCtx = win && (win.AudioContext || win.webkitAudioContext);
  let audioCtx: AudioContext | null = null;
  try {
    if (AudioCtx) audioCtx = new AudioCtx({ latencyHint: 'interactive' });
  } catch {
    audioCtx = null;
  }
  if (!audioCtx) {
    console.warn('[audio] WebAudio unavailable — running silent');
    return createSilentAudio();
  }
  return buildAudioEngine(ctx, audioCtx, null);
}

function buildAudioEngine(
  ctx: GameContext,
  audioCtx: BaseAudioContext & {
    state?: AudioContextState;
    listener: AudioListener;
    resume?: () => Promise<void>;
    suspend?: (...args: any[]) => Promise<void>;
  },
  offlineCache: { bufs: Map<string, AudioBuffer> } | null
): AudioModule {
  const events = ctx.events;
  const rand = Math.random;
  const isAudioRunning = (): boolean => (offlineCache ? true : audioCtx.state === 'running');
  const buffers: Map<string, AudioBuffer> = offlineCache ? offlineCache.bufs : new Map();
  const pendingCallbacks: Map<string, Array<(buf: AudioBuffer) => void>> = new Map();

  let genMs = 0;
  let bufferCount = 0;
  let bootMs = 0;

  function registerBuffer(key: string, pcm: RenderedPcm): AudioBuffer {
    const abuf = audioCtx.createBuffer(pcm.ch.length, pcm.ch[0].length, pcm.sr);
    for (let c = 0; c < pcm.ch.length; c++) abuf.getChannelData(c).set(pcm.ch[c]);
    buffers.set(key, abuf);
    bufferCount++;
    const waiters = pendingCallbacks.get(key);
    if (waiters) {
      pendingCallbacks.delete(key);
      for (const cb of waiters) {
        try {
          cb(abuf);
        } catch (err) {
          console.error('[audio] ready callback', err);
        }
      }
    }
    return abuf;
  }

  const targetSampleRate = (name: string): number | undefined => (Go[name].ir ? audioCtx.sampleRate : undefined);

  function synthSync(name: string, variant: number): AudioBuffer {
    const t0 = performance.now();
    const abuf = registerBuffer(`${name}#${variant}`, r_(name, variant, targetSampleRate(name))!);
    genMs += performance.now() - t0;
    return abuf;
  }

  const queue: QueuedSynthJob[] = [];
  const queuedNames = new Set<string>();
  for (const name of [...SYNTH_PRIORITY_ORDER, ...Object.keys(Go)]) {
    const entry = Go[name];
    if (!entry || queuedNames.has(name)) continue;
    queuedNames.add(name);
    for (let v = 0; v < entry.n; v++) {
      const key = `${name}#${v}`;
      if (!buffers.has(key)) {
        if (entry.boot) synthSync(name, v);
        else queue.push({ name, v, k: key, steps: null });
      }
    }
  }
  bootMs = genMs;

  let resolveReady!: () => void;
  const ready = new Promise<void>((res) => {
    resolveReady = res;
  });

  function drainSynthQueue(): void {
    const t0 = performance.now();
    while (queue.length) {
      const job = queue[0];
      if (buffers.has(job.k)) {
        queue.shift();
        continue;
      }
      if (!job.steps) job.steps = a_(job.name, job.v, targetSampleRate(job.name));
      let pcm: RenderedPcm | null = null;
      try {
        pcm = job.steps ? job.steps.step() : null;
      } catch (err) {
        console.error('[audio] synthesis failed for ' + job.k, err);
        queue.shift();
        continue;
      }
      if (pcm) {
        registerBuffer(job.k, pcm);
        queue.shift();
        if (Go[job.name].music) ensureMusicStarted();
      }
      if (performance.now() - t0 > 6) break;
    }
    genMs += performance.now() - t0;
    if (queue.length) setTimeout(drainSynthQueue, 12);
    else resolveReady();
  }

  if (offlineCache) resolveReady();
  else setTimeout(drainSynthQueue, 120);

  function whenReady(name: string, variant: number, cb: (buf: AudioBuffer) => void): void {
    const key = `${name}#${variant}`;
    const cached = buffers.get(key);
    if (cached) {
      cb(cached);
      return;
    }
    let list = pendingCallbacks.get(key);
    if (!list) {
      list = [];
      pendingCallbacks.set(key, list);
    }
    list.push(cb);
    const idx = queue.findIndex((j) => j.k === key);
    if (idx > 0 && !queue[idx].steps) {
      const [job] = queue.splice(idx, 1);
      queue.splice(queue[0] && queue[0].steps ? 1 : 0, 0, job);
    }
  }

  const gainNode = (val: number): GainNode => {
    const g = audioCtx.createGain();
    g.gain.value = val;
    return g;
  };

  // Master compressor -> soft clipper -> output volume
  const masterPre = gainNode(1);
  const compressor = audioCtx.createDynamicsCompressor();
  const postCompGain = gainNode(0.45);
  const clipper = audioCtx.createWaveShaper();
  const masterOut = gainNode(0.9);
  compressor.threshold.value = -10;
  compressor.knee.value = 6;
  compressor.ratio.value = 6;
  compressor.attack.value = 0.002;
  compressor.release.value = 0.14;
  {
    const curve = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) {
      const x = ((i / 2048) * 2 - 1) * 2;
      const ax = Math.abs(x);
      curve[i] = Math.sign(x) * (ax <= 0.6 ? ax : 0.6 + 0.4 * Math.tanh((ax - 0.6) / 0.4));
    }
    clipper.curve = curve;
    try {
      clipper.oversample = '2x';
    } catch {
      /* Safari fallback */
    }
  }
  masterPre.connect(compressor);
  compressor.connect(postCompGain);
  postCompGain.connect(clipper);
  clipper.connect(masterOut);
  masterOut.connect(audioCtx.destination);

  const worldFilter = audioCtx.createBiquadFilter();
  worldFilter.type = 'lowpass';
  worldFilter.frequency.value = 20000;
  worldFilter.Q.value = 0.5;
  const worldDuckGain = gainNode(1);
  worldFilter.connect(worldDuckGain);
  worldDuckGain.connect(masterPre);

  const buses: Record<'world' | 'near' | 'amb' | 'dry' | 'music', GainNode> = {
    world: gainNode(1),
    near: gainNode(0.95),
    amb: gainNode(0.55),
    dry: gainNode(1),
    music: gainNode(0.62),
  };
  buses.world.connect(worldFilter);
  buses.near.connect(worldFilter);
  buses.amb.connect(worldFilter);
  buses.dry.connect(masterPre);

  const musicDuckGain = gainNode(1);
  buses.music.connect(musicDuckGain);
  musicDuckGain.connect(masterPre);

  // Dual convolution reverb sends (outdoor & interior shed IRs)
  const irInput = gainNode(1);
  const irOutSend = gainNode(1);
  const irInSend = gainNode(0);
  const convOutdoor = audioCtx.createConvolver();
  const convShed = audioCtx.createConvolver();
  const revOutReturn = gainNode(0.75);
  const revInReturn = gainNode(0.95);
  const worldRevSend = gainNode(0.9);
  const nearRevSend = gainNode(0.32);
  const musicRevSend = gainNode(0.2);

  buses.world.connect(worldRevSend);
  worldRevSend.connect(irInput);
  buses.near.connect(nearRevSend);
  nearRevSend.connect(irInput);
  irInput.connect(irOutSend);
  irInput.connect(irInSend);
  irOutSend.connect(convOutdoor);
  irInSend.connect(convShed);
  convOutdoor.connect(revOutReturn);
  convShed.connect(revInReturn);
  revOutReturn.connect(worldFilter);
  revInReturn.connect(worldFilter);
  buses.music.connect(musicRevSend);
  musicRevSend.connect(convShed);

  whenReady('ir_outdoor', 0, (buf) => {
    convOutdoor.buffer = buf;
  });
  whenReady('ir_shed', 0, (buf) => {
    convShed.buffer = buf;
  });

  function setPannerPos(pan: PannerNode, x: number, y: number, z: number): void {
    if (pan.positionX) {
      pan.positionX.value = x;
      pan.positionY.value = y;
      pan.positionZ.value = z;
    } else {
      pan.setPosition(x, y, z);
    }
  }

  function createPanner(hrtf: boolean): PannerNode {
    const pan = audioCtx.createPanner();
    pan.panningModel = hrtf ? 'HRTF' : 'equalpower';
    pan.distanceModel = 'inverse';
    pan.refDistance = 3;
    pan.rolloffFactor = 0.6;
    pan.maxDistance = 400;
    pan.coneInnerAngle = 360;
    return pan;
  }

  const voicePools: Record<'world' | 'near' | 'dry' | 'music', VoiceSlot[]> = {
    world: [],
    near: [],
    dry: [],
    music: [],
  };

  function allocPoolSlot(bus: 'world' | 'near' | 'dry' | 'music', spatial: boolean): void {
    const slot: VoiceSlot = {
      g: gainNode(0),
      pan: null,
      src: null,
      end: 0,
      start: 0,
      name: '',
      pri: 0,
    };
    if (spatial) {
      slot.pan = createPanner(false);
      slot.g.connect(slot.pan);
      slot.pan.connect(buses[bus]);
    } else {
      slot.g.connect(buses[bus]);
    }
    voicePools[bus].push(slot);
  }
  for (let i = 0; i < 22; i++) allocPoolSlot('world', true);
  for (let i = 0; i < 12; i++) allocPoolSlot('near', false);
  for (let i = 0; i < 8; i++) allocPoolSlot('dry', false);
  for (let i = 0; i < 3; i++) allocPoolSlot('music', false);

  const listenerPos = { x: 0, y: 1.7, z: 0 };
  let unlocked = false;
  let paused = false;
  let userVolume = 0.9;
  let gameState = (ctx.game && ctx.game.state) || 'title';
  let targetInterior = 0;
  let smoothInterior = 0;
  let userIntensity = 0;
  let autoCombatHeat = 0;
  let smoothIntensity = 0;
  let lowpassHurt = 0;
  let musicDuck = 1;
  let pauseMute = 1;
  let ambFade = 0;
  let lastShotTime = -9;
  let lastTailTime = -9;
  let shotVariant = 0;
  let lastImpactT = -9;
  let lastRicochetT = -9;
  let lastRingT = -9;
  let lastShellT = -9;
  let lastAlertT = -9;
  let lastCompleteT = -9;
  let lastWhizT = -9;
  const nextVariant: Record<string, number> = {};
  const apiState: { autoIntensity: boolean } = { autoIntensity: true };

  function pickVoiceSlot(
    pool: VoiceSlot[],
    name: string,
    entry: { max?: number; pri?: number },
    now: number
  ): VoiceSlot | null {
    let freeSlot: VoiceSlot | null = null;
    let sameCount = 0;
    let oldestSame: VoiceSlot | null = null;
    let lowestPri: VoiceSlot | null = null;
    for (let i = 0; i < pool.length; i++) {
      const slot = pool[i];
      if (slot.end <= now) {
        if (!freeSlot) freeSlot = slot;
        continue;
      }
      if (slot.name === name) {
        sameCount++;
        if (!oldestSame || slot.start < oldestSame.start) oldestSame = slot;
      }
      if (!lowestPri || slot.pri < lowestPri.pri || (slot.pri === lowestPri.pri && slot.start < lowestPri.start)) {
        lowestPri = slot;
      }
    }
    if (sameCount >= (entry.max || 4)) return oldestSame;
    if (freeSlot) return freeSlot;
    return lowestPri && lowestPri.pri <= (entry.pri || 0) ? lowestPri : null;
  }

  function play(rawName: string, rawOpts: Record<string, any> = {}): boolean {
    const opts = rawOpts || {};
    let name = i_[rawName] || rawName;
    if (opts.surface) {
      if (name === 'impact_concrete') name = IMPACT_BY_SURFACE[opts.surface] || name;
      else if (name === 'step_concrete') name = STEP_BY_SURFACE[opts.surface] || name;
    }
    const entry = Go[name];
    if (!entry || entry.loop || entry.ir || !isAudioRunning()) return false;

    let variant = opts.variant as number | undefined;
    if (variant == null) {
      variant = nextVariant[name] = ((nextVariant[name] || 0) + 1 + (entry.n > 2 && rand() < 0.3 ? 1 : 0)) % entry.n;
    } else {
      variant %= entry.n;
    }

    let abuf = buffers.get(`${name}#${variant}`);
    if (!abuf) {
      if (ASYNC_DEFERRED_SOUNDS.has(name)) {
        const queuedAt = audioCtx.currentTime;
        whenReady(name, variant, () => {
          if (audioCtx.currentTime - queuedAt < 2.5) play(name, Object.assign({}, opts, { variant }));
        });
        return false;
      }
      abuf = synthSync(name, variant);
    }

    const now = audioCtx.currentTime;
    const pos = opts.pos as Vec3Like | undefined;
    const busName = (entry.bus || 'near') as 'world' | 'near' | 'dry' | 'music';
    const isSpatial = !!pos && busName === 'world';
    const pool = voicePools[isSpatial ? 'world' : busName === 'world' ? 'near' : busName] || voicePools.near;
    const slot = pickVoiceSlot(pool, name, entry, now);
    if (!slot) return false;

    let tStart = now + (+opts.delay || 0);
    const gParam = slot.g.gain;
    gParam.cancelScheduledValues(now);
    if (slot.end > now && slot.src) {
      gParam.setTargetAtTime(0, now, 0.004);
      try {
        slot.src.stop(now + 0.025);
      } catch {
        /* ignore ended */
      }
      tStart = Math.max(tStart, now + 0.025);
    }

    const jitter = opts.jitter != null ? +opts.jitter : 0.035;
    const rate = pi((+opts.pitch || 1) * (1 + (rand() * 2 - 1) * jitter), 0.25, 4);
    gParam.setValueAtTime((opts.gain != null ? +opts.gain : 1) * (1 - rand() * 0.08), tStart);

    if (isSpatial && slot.pan && pos) {
      const p = Array.isArray(pos) ? { x: pos[0], y: pos[1], z: pos[2] } : pos;
      setPannerPos(slot.pan, p.x || 0, p.y || 0, p.z || 0);
      slot.pan.refDistance = +opts.ref || (entry as any).ref || 3;
      slot.pan.rolloffFactor = opts.roll != null ? +opts.roll : (entry as any).roll != null ? +(entry as any).roll : 0.6;
    }

    const src = audioCtx.createBufferSource();
    src.buffer = abuf;
    src.playbackRate.value = rate;
    src.connect(slot.g);
    src.onended = () => {
      try {
        src.disconnect();
      } catch {
        /* ignore */
      }
    };
    src.start(tStart);
    slot.src = src;
    slot.start = tStart;
    slot.end = tStart + abuf.duration / rate + 0.03;
    slot.name = name;
    slot.pri = entry.pri || 0;
    return true;
  }

  const activeLoops = new Set<InternalLoopHandle>();
  const hrtfEnemyLoops = new Set<InternalLoopHandle>();
  const noop = (): void => {};
  let hasExternalEnemyLoop = false;
  const noopLoop: AudioLoopHandle = { setPos: noop, setGain: noop, setPitch: noop, stop: noop };

  function loop(name: string, rawOpts: Record<string, any> = {}): AudioLoopHandle {
    let opts = rawOpts || {};
    const entry = Go[name];
    if (!entry || !entry.loop) return noopLoop;

    const isEnemyExternal = (name === 'gull_rotor' || name === 'hound_servo') && !opts._auto;
    if (isEnemyExternal && !opts.hrtf) opts = Object.assign({ hrtf: true }, opts);

    const handle: InternalLoopHandle = {
      name,
      alive: true,
      d: 0,
      vT: 1,
      vC: 1,
      px: 0,
      py: 0,
      pz: 0,
      gT: opts.gain != null ? +opts.gain : 1,
      gC: 0,
      pT: +opts.pitch || 1,
      pC: +opts.pitch || 1,
      src: null,
      g: gainNode(0),
      pan: null,
      rate: +opts.fade || 6,
      setPos(p: Vec3Like) {
        if (!handle.pan || !p) return;
        if (Array.isArray(p)) {
          handle.px = p[0];
          handle.py = p[1];
          handle.pz = p[2];
        } else {
          handle.px = p.x || 0;
          handle.py = p.y || 0;
          handle.pz = p.z || 0;
        }
        if (Number.isFinite(handle.px + handle.py + handle.pz)) setPannerPos(handle.pan, handle.px, handle.py, handle.pz);
      },
      setGain(v: number) {
        handle.gT = Math.max(0, +v || 0);
      },
      setPitch(v: number) {
        handle.pT = pi(+v || 1, 0.25, 4);
      },
      stop(fadeSec?: number) {
        if (!handle.alive) return;
        handle.alive = false;
        activeLoops.delete(handle);
        hrtfEnemyLoops.delete(handle);
        const fade = fadeSec ?? 0.18;
        const now = audioCtx.currentTime;
        try {
          handle.g.gain.setValueAtTime(handle.gC, now);
          handle.g.gain.linearRampToValueAtTime(0, now + fade);
          if (handle.src) handle.src.stop(now + fade + 0.03);
        } catch {
          /* ignore */
        }
        setTimeout(() => {
          try {
            if (handle.src) handle.src.disconnect();
            handle.g.disconnect();
            if (handle.pan) handle.pan.disconnect();
          } catch {
            /* ignore */
          }
        }, (fade + 0.3) * 1000);
      },
    };

    let dest: AudioNode = handle.g;
    if (opts.pos) {
      handle.pan = createPanner(!!opts.hrtf);
      handle.pan.refDistance = +opts.ref || (entry as any).ref || 3;
      handle.pan.rolloffFactor = opts.roll != null ? +opts.roll : (entry as any).roll != null ? +(entry as any).roll : 0.6;
      handle.g.connect(handle.pan);
      dest = handle.pan;
    }
    const targetBus = ((opts.bus as string) || (opts.pos ? 'world' : entry.music ? 'music' : 'amb')) as keyof typeof buses;
    dest.connect(buses[targetBus]);

    if (opts.pos) handle.setPos(opts.pos as { x: number; y: number; z: number } | [number, number, number]);
    whenReady(name, 0, (buf) => {
      if (!handle.alive) return;
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.playbackRate.value = handle.pC;
      src.connect(handle.g);
      src.start(0, opts.offset != null ? +opts.offset : rand() * buf.duration);
      handle.src = src;
    });

    activeLoops.add(handle);
    if (isEnemyExternal) {
      hrtfEnemyLoops.add(handle);
      if (!hasExternalEnemyLoop) {
        hasExternalEnemyLoop = true;
        for (const e of [...trackedEnemies.keys()]) untrackEnemy(e);
      }
    }
    return handle;
  }

  const musicState: { on: boolean; t0?: number; layers: Record<string, MusicLayerSlot> } = {
    on: false,
    layers: {},
  };

  function ensureMusicStarted(): void {
    if (musicState.on || !isAudioRunning()) return;
    for (const layerName of MUSIC_LAYER_NAMES) {
      if (!buffers.has(`${layerName}#0`)) return;
    }
    const startAt = audioCtx.currentTime + 0.08;
    for (const layerName of MUSIC_LAYER_NAMES) {
      const g = gainNode(0);
      const s = audioCtx.createBufferSource();
      s.buffer = buffers.get(`${layerName}#0`)!;
      s.loop = true;
      s.connect(g);
      g.connect(buses.music);
      s.start(startAt);
      musicState.layers[layerName] = { g, s, c: 0 };
    }
    musicState.on = true;
    musicState.t0 = startAt;
  }

  function computeMusicMix(intensity: number): [number, number, number, number, number] {
    if (gameState === 'title') return [0.85, 0, 0, 0, 0.9];
    if (gameState === 'intro') return [0.8, 0, 0, 0, 0.6];
    if (gameState === 'dead') return [0.75, 0, 0, 0, 0];
    if (gameState === 'complete') return [0.6, 0, 0, 0, 0.7];
    return [
      0.6 + 0.3 * intensity,
      Pv(0.05, 0.5, intensity) * 0.85,
      Pv(0.4, 0.8, intensity) * 0.95,
      Pv(0.62, 1, intensity) * 0.8,
      0,
    ];
  }

  const ambLoops = {
    rain: loop('rain', { gain: 0, fade: 2 }),
    rainIn: loop('rain_interior', { gain: 0, fade: 2 }),
    wind: loop('wind', { gain: 0, fade: 2 }),
    sea: loop('sea', { gain: 0, pos: [33, -1, 0], fade: 2, bus: 'amb' }),
  };

  let smoothGust = 0.4;
  let targetGust = 0.4;
  let gustTick = 2;
  const harborCues = {
    fog: 14 + rand() * 14,
    gull: 5 + rand() * 8,
    hal: 4 + rand() * 6,
    bang: 20 + rand() * 25,
  };

  function updateHarborAmbience(dt: number, gainMul: number): void {
    const extMul = 1 - 0.7 * smoothInterior;
    if ((harborCues.fog -= dt) <= 0) {
      harborCues.fog = 40 + rand() * 30;
      const z = listenerPos.z + (rand() * 2 - 1) * 250;
      play('foghorn', {
        pos: [listenerPos.x + 320, 8, z],
        ref: 400,
        gain: 0.34 * gainMul * extMul,
        pitch: rand() < 0.3 ? 0.89 : 1,
        jitter: 0.01,
      });
    }
    if ((harborCues.gull -= dt) <= 0) {
      harborCues.gull = 9 + rand() * 16;
      const ang = rand() * 6.283;
      const dist = 35 + rand() * 50;
      play('gull_cry', {
        pos: [listenerPos.x + Math.cos(ang) * dist, 14 + rand() * 18, listenerPos.z + Math.sin(ang) * dist],
        ref: dist,
        roll: 1,
        gain: (0.16 + rand() * 0.16) * gainMul * extMul,
        jitter: 0.1,
      });
    }
    if ((harborCues.hal -= dt) <= 0) {
      harborCues.hal = 6 + rand() * 11;
      play('halyard', {
        pos: [29 + rand() * 8, 3 + rand() * 6, -8 + rand() * 32],
        ref: 16,
        roll: 0.5,
        gain: (0.3 + rand() * 0.3) * gainMul * extMul,
        jitter: 0.08,
      });
    }
    if ((harborCues.bang -= dt) <= 0) {
      harborCues.bang = 28 + rand() * 34;
      const ang = 1.6 + rand() * 3.2;
      play('container_bang', {
        pos: [listenerPos.x + Math.cos(ang) * 150, 4, listenerPos.z + Math.sin(ang) * 150],
        ref: 150,
        gain: (0.2 + rand() * 0.16) * gainMul * extMul,
        jitter: 0.12,
      });
    }
  }

  const trackedEnemies = new Map<any, TrackedEnemyAudio>();
  let enemyAuditT = 0;

  function trackEnemy(enemy: any): void {
    if (!enemy || hasExternalEnemyLoop || trackedEnemies.has(enemy) || enemy.alive === false) return;
    trackedEnemies.set(enemy, {
      h: null,
      type: enemy.type === 'hound' ? 'hound' : 'gull',
      lx: enemy.pos ? enemy.pos.x : 0,
      ly: enemy.pos ? enemy.pos.y : 0,
      lz: enemy.pos ? enemy.pos.z : 0,
      sp: 0,
      d: 1e9,
      tune: 0.96 + rand() * 0.1,
    });
  }

  function untrackEnemy(enemy: any): void {
    const info = trackedEnemies.get(enemy);
    if (!info) return;
    if (info.h) info.h.stop(0.12);
    trackedEnemies.delete(enemy);
  }

  const voiceCullList: Array<{ d: number; vT?: number; h?: AudioLoopHandle | null }> = [];

  function updateEnemyLoops(dt: number): void {
    enemyAuditT -= dt;
    if (enemyAuditT <= 0 && hasExternalEnemyLoop) {
      enemyAuditT = 0.25;
      voiceCullList.length = 0;
      for (const h of hrtfEnemyLoops) {
        h.d = Math.hypot(h.px - listenerPos.x, h.py - listenerPos.y, h.pz - listenerPos.z);
        voiceCullList.push(h);
      }
      voiceCullList.sort((a, b) => a.d - b.d);
      for (let i = 0; i < voiceCullList.length; i++) {
        voiceCullList[i].vT = i < 6 && voiceCullList[i].d < 90 ? 1 : 0;
      }
    }
    if (enemyAuditT <= 0) {
      enemyAuditT = 0.25;
      const list = ctx.enemies && ctx.enemies.list;
      if (Array.isArray(list)) {
        for (const e of list) {
          if (e && e.alive !== false && !trackedEnemies.has(e)) trackEnemy(e);
        }
      }
      voiceCullList.length = 0;
      for (const [e, info] of trackedEnemies) {
        if (e.alive === false || (Array.isArray(list) && list.indexOf(e) < 0)) {
          untrackEnemy(e);
          continue;
        }
        const pos = e.pos;
        if (pos) {
          info.d = Math.hypot(pos.x - listenerPos.x, pos.y - listenerPos.y, pos.z - listenerPos.z);
          voiceCullList.push(info);
        }
      }
      voiceCullList.sort((a, b) => a.d - b.d);
      for (let i = 0; i < voiceCullList.length; i++) {
        const info = voiceCullList[i] as TrackedEnemyAudio;
        const active = i < 6 && info.d < 90;
        if (active && !info.h) {
          info.h = loop(info.type === 'gull' ? 'gull_rotor' : 'hound_servo', {
            pos: [info.lx, info.ly, info.lz],
            gain: 0,
            hrtf: true,
            fade: 5,
            _auto: true,
          });
        } else if (!active && info.h) {
          info.h.stop(0.25);
          info.h = null;
        }
      }
    }
    for (const [e, info] of trackedEnemies) {
      const pos = e.pos;
      if (!pos) continue;
      if (dt > 0) {
        const instSpeed = Math.hypot(pos.x - info.lx, pos.y - info.ly, pos.z - info.lz) / dt;
        info.sp += (Math.min(instSpeed, 30) - info.sp) * Math.min(1, dt * 5);
      }
      info.lx = pos.x;
      info.ly = pos.y;
      info.lz = pos.z;
      if (!info.h) continue;
      info.h.setPos(pos);
      if (info.type === 'gull') {
        info.h.setGain(1);
        info.h.setPitch(info.tune * (0.94 + 0.3 * pi(info.sp / 10, 0, 1)));
      } else {
        const f = pi(info.sp / 3, 0, 1);
        info.h.setGain(0.3 + 0.5 * f);
        info.h.setPitch(info.tune * (0.88 + 0.3 * f));
      }
    }
  }

  let relayHums: RelayLoopEntry[] = [];

  function rebuildRelayHums(): void {
    for (const r of relayHums) r.h.stop(0.2);
    relayHums = [];
    const objectives = ctx.level && ctx.level.objectives;
    if (Array.isArray(objectives)) {
      objectives.forEach((obj, idx) => {
        if (obj && obj.pos) {
          const p = { x: obj.pos.x, y: (obj.pos.y || 0) + 1.2, z: obj.pos.z };
          relayHums.push({
            id: obj.id,
            index: idx,
            pos: p,
            h: loop('relay_hum', { pos: [p.x, p.y, p.z], gain: 0.9 }),
          });
        }
      });
    }
  }

  function cutRelayHum(ev: { id?: string | number; index?: number } = {}): void {
    let idx = relayHums.findIndex((r) => ev.id != null && r.id === ev.id);
    if (idx < 0 && ev.index != null) idx = relayHums.findIndex((r) => r.index === ev.index);
    if (idx >= 0) {
      const r = relayHums[idx];
      r.h.stop(0.08);
      relayHums.splice(idx, 1);
      play('relay_cut', { pos: r.pos, gain: 1 });
    } else {
      play('relay_cut', { gain: 0.8 });
    }
  }

  const vecPos = (v: unknown): { x: number; y: number; z: number } | null =>
    v && typeof (v as { x?: number }).x === 'number' ? (v as { x: number; y: number; z: number }) : null;

  function playRifleTail(gain: number): void {
    const k = smoothInterior;
    if (k < 0.95) play('rifle_tail_out', { gain: gain * (1 - k), jitter: 0.03 });
    if (k > 0.05) play('rifle_tail_in', { gain: gain * k, jitter: 0.03 });
    lastTailTime = audioCtx.currentTime;
  }

  const onEvent = (evName: string, handler: (payload: Record<string, any>) => void): void => {
    if (events && events.on) {
      (events.on as (e: string, h: (p: any) => void) => void)(evName, (payload) => {
        try {
          handler((payload as Record<string, any>) || {});
        } catch (err) {
          console.error('[audio] ' + evName, err);
        }
      });
    }
  };

  onEvent('weapon:fire', () => {
    shotVariant = (shotVariant + 1) & 3;
    play('rifle_shot', { variant: shotVariant, gain: 1, jitter: 0.012 });
    const now = audioCtx.currentTime;
    lastShotTime = now;
    if (now - lastTailTime > 0.28) playRifleTail(1);
    musicDuck = Math.min(musicDuck, 0.55);
    if (autoCombatHeat > 0.3) autoCombatHeat = Math.min(1, autoCombatHeat + 0.015);
  });
  onEvent('weapon:dry', () => play('rifle_dry', { gain: 0.9 }));
  onEvent('weapon:reload', (ev) => {
    if (ev.phase === 'magout') play('reload_magout');
    else if (ev.phase === 'magin') play('reload_magin');
    else if (ev.phase === 'bolt') play('reload_bolt');
    else if (ev.phase === 'start') play('jump', { gain: 0.5, pitch: 1.3 });
  });
  onEvent('weapon:melee', () => play('jump', { gain: 0.9, pitch: 1.2 }));
  onEvent('shell:bounce', (ev) => {
    const now = audioCtx.currentTime;
    if (now - lastShellT < 0.04) return;
    lastShellT = now;
    if (ev.surface === 'water') {
      play('impact_water', { pos: vecPos(ev.pos), gain: 0.25, pitch: 1.7 });
    } else {
      play('shell_bounce', {
        pos: vecPos(ev.pos),
        gain: ev.surface === 'metal' ? 1 : 0.8,
        pitch: ev.surface === 'metal' ? 1.12 : 1,
      });
    }
  });
  onEvent('impact', (ev) => {
    const now = audioCtx.currentTime;
    if (now - lastImpactT < 0.022) return;
    lastImpactT = now;
    const pt = vecPos(ev.point);
    const surf = String(ev.surface || 'concrete');
    if (ev.enemy) {
      play('impact_enemy', { pos: pt, gain: ev.part === 'weak' ? 1 : 0.85, pitch: ev.part === 'weak' ? 1.25 : 1 });
      return;
    }
    if (ev.from === 'enemy' && pt && ev.dir && typeof ev.dir.x === 'number' && now - lastWhizT > 0.09) {
      const d = ev.dir;
      const d2 = d.x * d.x + d.y * d.y + d.z * d.z || 1;
      const proj = ((listenerPos.x - pt.x) * d.x + (listenerPos.y - pt.y) * d.y + (listenerPos.z - pt.z) * d.z) / d2;
      if (proj < -1.5) {
        const cx = pt.x + d.x * proj;
        const cy = pt.y + d.y * proj;
        const cz = pt.z + d.z * proj;
        const dist = Math.hypot(listenerPos.x - cx, listenerPos.y - cy, listenerPos.z - cz);
        if (dist < 3.2) {
          lastWhizT = now;
          play('whiz', { pos: { x: cx, y: cy, z: cz }, gain: pi(1.15 - dist / 3.5, 0.3, 1), jitter: 0.1 });
        }
      }
    }
    play(IMPACT_BY_SURFACE[surf] || 'impact_concrete', {
      pos: pt,
      gain: ev.from === 'enemy' ? 0.8 : 0.9,
      pitch: surf === 'dirt' ? 0.8 : surf === 'rubber' ? 0.7 : 1,
      jitter: 0.07,
    });
    if (now - lastRicochetT > 0.22 && ((surf === 'metal' && rand() < 0.24) || (surf === 'concrete' && rand() < 0.07))) {
      lastRicochetT = now;
      play('ricochet', { pos: pt, gain: 0.75, delay: 0.012, jitter: 0.12 });
    }
  });
  onEvent('player:step', (ev) => {
    let surf = String(ev.surface || 'concrete');
    try {
      if (ev.pos && ctx.ground && ctx.ground.isPuddle && ctx.ground.isPuddle(ev.pos.x, ev.pos.z)) surf = 'water';
    } catch {
      /* ignore */
    }
    play(STEP_BY_SURFACE[surf] || 'step_concrete', {
      gain: (ev.sprint ? 0.8 : 0.55) * (surf === 'water' ? 0.9 : 1),
      pitch: (ev.sprint ? 1.05 : 1) * (surf === 'wood' ? 1.18 : 1),
      jitter: 0.06,
    });
  });
  onEvent('player:jump', () => play('jump', { gain: 0.8 }));
  onEvent('player:land', (ev) => {
    const gain = pi(0.35 + (Math.abs(ev.speed) || 4) / 10, 0.35, 1);
    play('land', { gain });
    if (ev.surface === 'water' || ev.surface === 'metal') {
      play(STEP_BY_SURFACE[ev.surface], { gain: gain * 0.8, pitch: 0.9 });
    }
  });
  onEvent('player:hit', (ev) => {
    const dmg = +ev.amount || 10;
    const now = audioCtx.currentTime;
    play('hurt', { gain: pi(0.5 + dmg / 40, 0.5, 1), jitter: 0.08 });
    if (dmg >= 6 && now - lastRingT > 1.8) {
      lastRingT = now;
      play('ear_ring', { gain: pi(dmg / 28, 0.3, 1), jitter: 0.02 });
    }
    lowpassHurt = Math.max(lowpassHurt, pi(dmg / 40, 0.2, 0.7));
    autoCombatHeat = Math.min(1, Math.max(autoCombatHeat, 0.6) + 0.15);
  });
  onEvent('player:dead', () => {
    if (audioCtx.currentTime - lastCompleteT > 1) {
      lastCompleteT = audioCtx.currentTime;
      play('death', { gain: 1, jitter: 0 });
    }
    lowpassHurt = 1;
  });
  onEvent('enemy:spawn', (ev) => trackEnemy(ev.enemy));
  onEvent('enemy:alert', (ev) => {
    autoCombatHeat = Math.max(autoCombatHeat, 0.6);
    const now = audioCtx.currentTime;
    if (now - lastAlertT < 0.12) return;
    lastAlertT = now;
    const enemy = ev.enemy || {};
    play('alert', { pos: vecPos(enemy.pos) || vecPos(ev.pos), variant: enemy.type === 'hound' ? 1 : 0, gain: 0.9 });
  });
  onEvent('enemy:fire', (ev) => {
    const kind = ev.type || (ev.enemy && ev.enemy.type);
    const pos = vecPos(ev.pos) || (ev.enemy && vecPos(ev.enemy.pos));
    play(kind === 'hound' ? 'hound_fire' : 'gull_fire', { pos, gain: 1, jitter: 0.04 });
    autoCombatHeat = Math.min(1, Math.max(autoCombatHeat, 0.6) + 0.05);
  });
  onEvent('enemy:step', (ev) => {
    if (ev.crash) {
      play('hound_step', { pos: vecPos(ev.pos), gain: 1, pitch: 0.72 });
      play('impact_metal', { pos: vecPos(ev.pos), gain: 0.8, pitch: 0.55 });
      return;
    }
    if (ev.type !== 'gull') {
      play('hound_step', { pos: vecPos(ev.pos), gain: pi(0.6 + (+ev.speed || 2) * 0.1, 0.6, 1), jitter: 0.06 });
    }
  });
  onEvent('enemy:telegraph', (ev) => {
    const enemy = ev.enemy || {};
    const kind = ev.type || enemy.type;
    const dur = pi(+ev.time || 0.55, 0.15, 1.5);
    play('telegraph', {
      pos: vecPos(ev.pos) || vecPos(enemy.pos),
      variant: kind === 'hound' ? 1 : 0,
      pitch: 0.55 / dur,
      gain: ev.melee ? 0.7 : 1,
      jitter: 0,
    });
    autoCombatHeat = Math.max(autoCombatHeat, 0.6);
  });
  onEvent('enemy:melee', (ev) => {
    const pos = vecPos(ev.pos) || (ev.enemy && vecPos(ev.enemy.pos));
    play('hound_step', { pos, gain: 1, pitch: 0.8 });
    play('impact_metal', { pos, gain: 0.9, pitch: 0.7 });
    play('hurt', { gain: 0.6 });
  });
  onEvent('enemy:killed', (ev) => {
    const enemy = ev.enemy;
    const kind = ev.type || (enemy && enemy.type);
    const pos = vecPos(ev.pos) || (enemy && vecPos(enemy.pos));
    if (enemy) untrackEnemy(enemy);
    play(kind === 'hound' ? 'hound_die' : 'gull_die', { pos, gain: 1, jitter: 0.05 });
  });
  onEvent('explosion', (ev) => {
    const sz = pi(+ev.size || 1, 0.3, 3);
    const pos = vecPos(ev.pos);
    play('explosion', {
      pos,
      gain: pi(0.6 + 0.25 * sz, 0.5, 1.1),
      pitch: pi(1.12 - 0.1 * sz, 0.8, 1.15),
      jitter: 0.04,
    });
    if (pos) {
      const dist = Math.hypot(pos.x - listenerPos.x, pos.y - listenerPos.y, pos.z - listenerPos.z);
      lowpassHurt = Math.max(lowpassHurt, pi(1 - (dist - 5) / 10, 0, 0.8));
    }
    autoCombatHeat = Math.max(autoCombatHeat, 0.6);
    musicDuck = Math.min(musicDuck, 0.4);
  });
  onEvent('objective:done', (ev) => {
    cutRelayHum(ev);
    play('objective', { delay: 0.35, gain: 1, jitter: 0 });
  });
  onEvent('objective:all', () => play('objective_all', { delay: 2.2, gain: 1, jitter: 0 }));

  const triggerComplete = (): void => {
    const now = audioCtx.currentTime;
    if (now - lastCompleteT > 6) {
      lastCompleteT = now;
      play('complete', { gain: 1, jitter: 0 });
    }
  };
  onEvent('extraction:reached', triggerComplete);
  onEvent('thunder', (ev) => {
    const level = pi(ev.intensity != null ? +ev.intensity : 0.6, 0.1, 1);
    play('thunder', {
      variant: level > 0.6 ? 1 : 0,
      delay: 0.5 + (1 - level) * 2 + rand() * 0.6,
      gain: 0.35 + 0.65 * level,
      jitter: 0.1,
    });
  });
  onEvent('ui:click', () => play('ui_click'));
  onEvent('ui:hover', () => play('ui_hover'));
  onEvent('game:state', (ev) => {
    const prev = gameState;
    gameState = ev.state || gameState;
    if (gameState === 'playing' && prev !== 'paused') {
      autoCombatHeat = 0;
      lowpassHurt = 0;
      rebuildRelayHums();
      for (const e of [...trackedEnemies.keys()]) {
        if (e.alive === false) untrackEnemy(e);
      }
    }
    if (gameState === 'complete') triggerComplete();
    if (gameState === 'paused') paused = true;
    else if (prev === 'paused') paused = false;
  });

  function resume(): void {
    unlocked = true;
    if (audioCtx.state !== 'running' && audioCtx.state !== 'closed' && audioCtx.resume) {
      try {
        const p = audioCtx.resume();
        if (p && p.catch) p.catch(() => {});
      } catch {
        /* ignore */
      }
    }
  }

  if (typeof window !== 'undefined' && !offlineCache) {
    const onUnlock = (): void => {
      resume();
      if (isAudioRunning()) {
        for (const ev of ['pointerdown', 'keydown', 'touchend', 'mousedown']) window.removeEventListener(ev, onUnlock, true);
      }
    };
    for (const ev of ['pointerdown', 'keydown', 'touchend', 'mousedown']) {
      window.addEventListener(ev, onUnlock, { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', () => {
      try {
        if (document.hidden && audioCtx.suspend) audioCtx.suspend();
        else if (unlocked && audioCtx.resume) audioCtx.resume();
      } catch {
        /* ignore */
      }
    });
  }

  function update(dtInput: number): void {
    const dt = Math.min(Math.max(+dtInput || 0, 0), 0.25);
    const cam = ctx.camera;
    const listener = audioCtx.listener;
    if (cam && cam.matrixWorld) {
      const m = cam.matrixWorld.elements;
      listenerPos.x = m[12];
      listenerPos.y = m[13];
      listenerPos.z = m[14];
      if (Number.isFinite(listenerPos.x + listenerPos.y + listenerPos.z + m[8] + m[4])) {
        if (listener.positionX) {
          listener.positionX.value = listenerPos.x;
          listener.positionY.value = listenerPos.y;
          listener.positionZ.value = listenerPos.z;
          listener.forwardX.value = -m[8];
          listener.forwardY.value = -m[9];
          listener.forwardZ.value = -m[10];
          listener.upX.value = m[4];
          listener.upY.value = m[5];
          listener.upZ.value = m[6];
        } else {
          listener.setPosition(listenerPos.x, listenerPos.y, listenerPos.z);
          listener.setOrientation(-m[8], -m[9], -m[10], m[4], m[5], m[6]);
        }
      }
    }

    const boxes = ctx.level && ctx.level.interiorBoxes;
    if (Array.isArray(boxes) && boxes.length) {
      let inside = 0;
      for (const box of boxes) {
        if (
          box &&
          box.min &&
          box.max &&
          listenerPos.x > box.min.x &&
          listenerPos.x < box.max.x &&
          listenerPos.y > box.min.y - 0.5 &&
          listenerPos.y < box.max.y &&
          listenerPos.z > box.min.z &&
          listenerPos.z < box.max.z
        ) {
          inside = 1;
          break;
        }
      }
      targetInterior = inside;
    }

    const expSmooth = (rate: number): number => 1 - Math.exp(-dt * rate);
    smoothInterior += (targetInterior - smoothInterior) * expSmooth(3);
    irOutSend.gain.value = 1 - 0.9 * smoothInterior;
    irInSend.gain.value = smoothInterior;
    if (!isAudioRunning()) return;

    ensureMusicStarted();
    const now = audioCtx.currentTime;
    if (lastShotTime > lastTailTime + 0.02 && now - lastShotTime > 0.1) playRifleTail(0.9);

    const activePlay = gameState === 'playing' || gameState === 'intro';
    ambFade += ((paused ? 0 : gameState === 'title' ? 0.6 : gameState === 'dead' ? 0.7 : 1) - ambFade) * expSmooth(1.2);
    pauseMute += ((paused ? 0 : 1) - pauseMute) * expSmooth(12);
    worldDuckGain.gain.value = pauseMute;
    lowpassHurt += ((gameState === 'dead' ? 0.85 : 0) - lowpassHurt) * expSmooth(gameState === 'dead' ? 3 : 0.9);
    worldFilter.frequency.value = 20000 * Math.pow(0.03, pi(lowpassHurt, 0, 1));
    masterOut.gain.value = userVolume;

    if ((gustTick -= dt) <= 0) {
      gustTick = 3 + rand() * 6;
      targetGust = 0.12 + rand() * 0.88;
    }
    smoothGust += (targetGust - smoothGust) * expSmooth(0.5);
    ambLoops.rain.setGain(ambFade * (1 - 0.93 * smoothInterior) * 0.95);
    ambLoops.rainIn.setGain(ambFade * smoothInterior * 0.95);
    ambLoops.wind.setGain(ambFade * (0.3 + 0.7 * smoothGust) * (1 - 0.65 * smoothInterior) * 0.75);
    ambLoops.wind.setPitch(0.9 + 0.25 * smoothGust);
    ambLoops.sea.setGain(ambFade * (1 - 0.5 * smoothInterior) * 1);
    ambLoops.sea.setPos([33, -1, pi(listenerPos.z, -28, 26)]);

    if (!paused && (activePlay || gameState === 'title' || gameState === 'complete')) {
      updateHarborAmbience(dt, gameState === 'title' ? 0.7 : 1);
    }
    if (!paused) updateEnemyLoops(dt);

    autoCombatHeat = Math.max(0, autoCombatHeat - dt * (trackedEnemies.size ? 0.045 : 0.14));
    const targetInt = activePlay || paused ? Math.max(userIntensity, apiState.autoIntensity ? Math.max(0.15, autoCombatHeat) : 0) : 0;
    smoothIntensity += (targetInt - smoothIntensity) * expSmooth(2);
    musicDuck += (1 - musicDuck) * expSmooth(3.5);
    musicDuckGain.gain.value = musicDuck * (paused ? 0.45 : 1);

    if (musicState.on) {
      const weights = computeMusicMix(smoothIntensity);
      const stepW = expSmooth(1 / 0.5);
      for (let i = 0; i < MUSIC_LAYER_NAMES.length; i++) {
        const layer = musicState.layers[MUSIC_LAYER_NAMES[i]];
        layer.c += (weights[i] - layer.c) * stepW;
        layer.g.gain.value = layer.c;
      }
    }

    for (const h of activeLoops) {
      h.vC += (h.vT - h.vC) * expSmooth(4);
      h.gC += (h.gT * h.vC - h.gC) * expSmooth(h.rate);
      h.g.gain.value = h.gC;
      if (h.src && Math.abs(h.pT - h.pC) > 1e-4) {
        h.pC += (h.pT - h.pC) * expSmooth(8);
        h.src.playbackRate.value = h.pC;
      }
    }
  }

  async function selfTest(opts: { seconds?: number; interior?: boolean } = {}): Promise<Record<string, any>> {
    await ready;
    const sr = audioCtx.sampleRate;
    const duration = opts.seconds || 10;
    const offline = new OfflineAudioContext(2, sr * duration, sr);
    const busListeners = new Map<string, Array<(p: any) => void>>();
    const mockEvents = {
      on(ev: string, fn: (p: any) => void) {
        if (!busListeners.has(ev)) busListeners.set(ev, []);
        busListeners.get(ev)!.push(fn);
      },
      emit(ev: string, payload?: any) {
        for (const fn of busListeners.get(ev) || []) fn(payload);
      },
    };
    const matElements = new Float32Array(16);
    matElements[0] = matElements[5] = matElements[10] = matElements[15] = 1;
    matElements[13] = 1.7;

    const testUnits = [
      { type: 'gull', alive: true, pos: { x: 6, y: 4, z: -9 } },
      { type: 'hound', alive: true, pos: { x: -8, y: 0, z: -14 } },
      { type: 'gull', alive: true, pos: { x: 0, y: 5, z: -30 } },
    ];
    const interiorBox = { min: { x: -99, y: -9, z: -99 }, max: { x: 99, y: 99, z: 99 } };
    const mockCtx = {
      events: mockEvents,
      params: {},
      camera: { matrixWorld: { elements: matElements } },
      enemies: { list: [] as Array<{ type: string; alive: boolean; pos: { x: number; y: number; z: number } }> },
      level: {
        interiorBoxes: opts.interior ? [interiorBox] : [{ min: { x: 500, y: 0, z: 500 }, max: { x: 501, y: 1, z: 501 } }],
        objectives: [{ id: 'A', pos: { x: 4, y: 0, z: 3 } }],
      },
    } as unknown as GameContext;

    const offEngine = buildAudioEngine(mockCtx, offline, { bufs: buffers });
    const stepDt = 0.02;
    let steps = 0;
    const runTick = (tick: number): void => {
      const t = tick * stepDt;
      if (tick === 0) mockEvents.emit('game:state', { state: 'playing' });
      if (t < 3 && tick % 23 === 0) mockEvents.emit('player:step', { surface: 'concrete', sprint: false });
      if (tick === 150) {
        for (const u of testUnits) {
          mockCtx.enemies.list.push(u as any);
          mockEvents.emit('enemy:spawn', { enemy: u });
        }
        mockEvents.emit('enemy:alert', { enemy: testUnits[0] });
        offEngine.setIntensity(1);
      }
      if (t >= 3 && t < 6) {
        if (tick % 4 === 0 && (t < 4.2 || t > 4.8)) {
          mockEvents.emit('weapon:fire', {});
          mockEvents.emit('impact', { point: { x: 4, y: 1, z: -12 }, surface: tick % 8 ? 'metal' : 'concrete', from: 'player' });
          mockEvents.emit('shell:bounce', { pos: { x: 0.6, y: 0, z: 0.2 }, surface: 'concrete' });
        }
        if (tick % 13 === 0) mockEvents.emit('enemy:fire', { enemy: testUnits[0], pos: testUnits[0].pos, type: 'gull' });
        if (tick % 17 === 0) mockEvents.emit('enemy:fire', { enemy: testUnits[1], pos: testUnits[1].pos, type: 'hound' });
        if (tick % 25 === 0) mockEvents.emit('enemy:step', { pos: testUnits[1].pos, type: 'hound' });
      }
      if (tick === 300) mockEvents.emit('explosion', { pos: { x: 3, y: 0, z: -5 }, size: 1.5 });
      if (tick === 350) mockEvents.emit('player:hit', { amount: 20 });
      if (tick === 360) {
        testUnits[0].alive = false;
        mockEvents.emit('enemy:killed', { enemy: testUnits[0], pos: testUnits[0].pos, type: 'gull' });
      }
      if (tick === 400) {
        mockEvents.emit('objective:done', { id: 'A', index: 0, total: 3 });
        offEngine.setIntensity(0.15);
      }
    };

    for (let tick = 1; tick * stepDt < duration - 0.01; tick++) {
      offline.suspend(tick * stepDt).then(() => {
        runTick(tick);
        offEngine.update(stepDt);
        steps++;
        offline.resume();
      });
    }
    runTick(0);
    offEngine.update(stepDt);

    const r0 = performance.now();
    const rendered = await offline.startRendering();
    const renderMs = performance.now() - r0;
    const chL = rendered.getChannelData(0);
    const chR = rendered.getChannelData(1);
    const winN = Math.round(sr / 2);
    const rmsDb: number[] = [];
    let peak = 0;
    let over = 0;
    let nan = 0;

    for (let wIdx = 0; wIdx * winN < chL.length; wIdx++) {
      let sumSq = 0;
      for (let i = wIdx * winN; i < (wIdx + 1) * winN && i < chL.length; i++) {
        const l = chL[i];
        const r = chR[i];
        if (!(Math.abs(l) < 1e9) || !(Math.abs(r) < 1e9)) nan++;
        const pk = Math.max(Math.abs(l), Math.abs(r));
        if (pk > peak) peak = pk;
        if (pk >= 0.999) over++;
        sumSq += l * l + r * r;
      }
      rmsDb.push(+(10 * Math.log10(sumSq / (2 * winN) + 1e-12)).toFixed(1));
    }

    return {
      interior: !!opts.interior,
      renderMs: Math.round(renderMs),
      steps,
      peak: +peak.toFixed(3),
      over,
      nan,
      rmsDb,
      inst: offEngine.debug(),
    };
  }

  return Object.assign(apiState, {
    ctx: audioCtx,
    resume,
    play,
    loop,
    update,
    ready,
    selfTest,
    setIntensity(v: number) {
      userIntensity = pi(+v || 0, 0, 1);
    },
    setInterior(v: number) {
      targetInterior = pi(+v || 0, 0, 1);
    },
    setVolume(v: number) {
      userVolume = pi(+v, 0, 1);
      if (!Number.isFinite(userVolume)) userVolume = 0.9;
      masterOut.gain.value = userVolume;
    },
    setPaused(v: boolean) {
      paused = !!v;
    },
    names: Object.keys(Go).filter((k) => !Go[k].ir),
    get intensity() {
      return smoothIntensity;
    },
    get interior() {
      return smoothInterior;
    },
    debug() {
      let activeVoices = 0;
      const now = audioCtx.currentTime;
      for (const bus of Object.keys(voicePools) as Array<keyof typeof voicePools>) {
        for (const slot of voicePools[bus]) {
          if (slot.end > now) activeVoices++;
        }
      }
      return {
        state: audioCtx.state,
        sampleRate: audioCtx.sampleRate,
        buffers: bufferCount,
        queued: queue.length,
        genMs: Math.round(genMs),
        bootMs: Math.round(bootMs),
        voices: activeVoices,
        loops: activeLoops.size,
        tracked: trackedEnemies.size,
        music: musicState.on,
        intensity: +smoothIntensity.toFixed(2),
        interior: +smoothInterior.toFixed(2),
        gameState,
        reverb: [!!convOutdoor.buffer, !!convShed.buffer],
      };
    },
  }) as AudioModule;
}

export { c_ as createAudio };
