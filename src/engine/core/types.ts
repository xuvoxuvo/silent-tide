/**
 * Core engine type contracts for Vein Breaker / Saltline modular runtime.
 * 核心引擎类型契约：统一描述上下文 ctx、事件总线、渲染管线、材质、物理、场景与特效接口。
 */

import type * as THREE from 'three';
import type { I18nService, LangSetting, LocaleId } from './i18n.js';
export type { I18nService, LangSetting, LocaleId };

export type QualityName = 'test' | 'low' | 'medium' | 'high' | 'ultra';

export interface QualityPreset {
  name: QualityName;
  scale: number;
  msaa: number;
  shadow: number;
  tex: number;
  volSteps: number;
  ao: boolean;
  planar: number;
  bloom: boolean;
  motionBlur: boolean;
  rain: number;
}

export interface WorldBounds {
  min: THREE.Vector3;
  max: THREE.Vector3;
  groundY: number;
  seaY: number;
  quayX: number;
}

export interface SunConfig {
  dir: THREE.Vector3;
  color: THREE.Color;
  intensity: number;
}

export interface SkyColors {
  zenith: THREE.Color;
  horizon: THREE.Color;
  horizonAway: THREE.Color;
  fog: THREE.Color;
}

export interface PlayerDimensions {
  eye: number;
  crouchEye: number;
  radius: number;
  height: number;
  fov: number;
  viewFov: number;
}

export interface Rng {
  (): number;
  range(min: number, max: number): number;
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  sign(): -1 | 1;
  fork(): Rng;
}

export type GameEventMap = Record<string, any>;

export interface EventBus {
  on<K extends keyof GameEventMap>(event: K, handler: (payload: GameEventMap[K]) => void): () => void;
  off<K extends keyof GameEventMap>(event: K, handler: (payload: GameEventMap[K]) => void): void;
  emit<K extends keyof GameEventMap>(event: K, payload?: GameEventMap[K]): void;
}

export interface PostTune {
  volSigma: number;
  volMaxDist: number;
  volFarHaze: number;
  volSunScale: number;
  volAmbient: number;
  volInteriorDust: number;
  aoRadius: number;
  aoIntensity: number;
  bloom: number;
  bloomMix: number;
  dirt: number;
  streak: number;
  streakThreshold: number;
  flare: number;
  key: number;
  minExposure: number;
  maxExposure: number;
  adaptTau: number;
  agxMix: number;
  ca: number;
  vignette: number;
  grain: number;
  sharpen: number;
  lookPower: number;
  lookSat: number;
  grade: number;
}

export interface PostState {
  damage: number;
  lowHealth: number;
  ads: number;
  flash: number;
  fade: number;
  saturation: number;
  focusDist?: number;
  shake?: number;
  wet?: number;
}

export interface PostAdaptStats {
  lum: number;
  auto: number;
  sunVis: number;
}

export interface PostPipeline {
  readAdapt(): PostAdaptStats | null;
  run(args: {
    hdr: THREE.WebGLRenderTarget;
    camera: THREE.PerspectiveCamera;
    sun: THREE.DirectionalLight;
    dt: number;
    post: PostState;
    exposure: number;
    time: number;
    fast: boolean;
    thunder: number;
  }): void;
  resize(w: number, h: number): void;
  copyDepth(depthTex: THREE.DepthTexture): void;
  ensureDepthCopy(): THREE.DepthTexture | null;
  applyQuality(): void;
  dispose(): void;
  materials: THREE.ShaderMaterial[];
  rt: Record<string, any>;
  size: { w: number; h: number; hw: number; hh: number };
  TUNE: PostTune;
  autoExposure: boolean;
  pass(mat: THREE.Material, target: THREE.WebGLRenderTarget | null): void;
  quad: THREE.Mesh;
  fsCam: THREE.OrthographicCamera;
}

export interface SkyDomeHandle {
  mesh: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial>;
  material: THREE.ShaderMaterial;
  geometry: THREE.BoxGeometry;
}

export interface ShadowFrustum {
  width: number;
  height: number;
  depth: number;
}

export interface LightPoolHandle {
  light: THREE.PointLight;
  release(): void;
}

export interface LightPool {
  flash(pos: THREE.Vector3, color?: number, intensity?: number, distance?: number, duration?: number): void;
  acquire(): LightPoolHandle | null;
  update(dt: number): void;
}

export interface RenderStats {
  calls: number;
  tris: number;
  geos: number;
  tex: number;
  programs: number;
  res: [number, number];
  scale: number;
  advanced: boolean;
  softShadows: boolean;
  adapt?: PostAdaptStats | null;
}

export interface RenderModule {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  viewCamera: THREE.PerspectiveCamera;
  sun: THREE.DirectionalLight;
  sky: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial>;
  sunDir: THREE.Vector3;
  env: THREE.Texture | null;
  interiorEnv: THREE.Texture | null;
  viewFill?: number;
  post: PostState;
  exposure: number;
  lightPool: LightPool;
  resolution: THREE.Vector2;
  depthTextureIsLive: boolean;
  tune: Partial<PostTune>;
  readonly advanced: boolean;
  autoExposure: boolean;
  readonly depthTexture: THREE.DepthTexture | null;
  addPrePass(fn: (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) => void): void;
  renderWorld(cam: THREE.Camera, target: THREE.WebGLRenderTarget | null): void;
  onLevelReady(): Promise<void>;
  setQuality(q: QualityPreset): void;
  resize(): void;
  frame(dt: number): void;
  stats(): RenderStats;
  captureInteriorProbe?: () => void;
}

export interface MaterialOptions {
  triplanar?: boolean;
  doubleSide?: boolean;
  interior?: boolean;
  scale?: number;
  vertexColors?: boolean;
  fx?: boolean;
  color?: number | string | THREE.Color;
}

export interface DecalHandle {
  material: THREE.Material;
  aspect: number;
}

export interface MaterialsModule {
  stub?: boolean;
  get(name: string, opts?: MaterialOptions): THREE.MeshStandardMaterial;
  emissive(color?: number, intensity?: number): THREE.MeshBasicMaterial;
  decal(name: string): DecalHandle;
  label(text: string, opts?: Record<string, any>): DecalHandle;
  number?(n: number, opts?: Record<string, any>): DecalHandle;
  names: string[];
  decalNames?: string[];
  uniforms: {
    wet: { value: number };
  };
  update(dt: number): void;
  prewarm?(names?: string[]): void;
  stats?(): { sets: number; textureMB: number; genMs: number; decalMB: number };
  tileOf?(name: string): number | [number, number];
}

export interface CollisionBox {
  min: THREE.Vector3;
  max: THREE.Vector3;
  surface: string;
  tag: string;
  noNav: boolean;
  bulletOnly: boolean;
  playerOnly: boolean;
}

export interface RaycastHit {
  dist: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  surface: string;
  box: CollisionBox | null;
}

export interface CapsuleMoveResult {
  onGround: boolean;
  hitWall: boolean;
  hitCeil: boolean;
  surface: string;
}

export interface NavGridData {
  blocked: Uint8Array;
  w: number;
  h: number;
  minX: number;
  minZ: number;
  cell: number;
}

export interface NavGrid {
  cell: number;
  isWalkable(x: number, z: number): boolean;
  findPath(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] | null;
  randomPoint(center: THREE.Vector3, radius: number): THREE.Vector3;
  clearLine(a: THREE.Vector3, b: THREE.Vector3): boolean;
  _grid(): NavGridData;
}

export interface PhysicsModule {
  boxes: CollisionBox[];
  bounds: { min: THREE.Vector3; max: THREE.Vector3 };
  addBox(min: THREE.Vector3 | number[], max: THREE.Vector3 | number[], opts?: Record<string, any>): CollisionBox;
  removeBox(box: CollisionBox): void;
  build(): void;
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist?: number): RaycastHit | null;
  lineOfSight(a: THREE.Vector3, b: THREE.Vector3): boolean;
  groundHeight(x: number, z: number, maxY?: number): number;
  moveCapsule(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    dt: number,
    radius?: number,
    height?: number,
    stepUp?: boolean
  ): CapsuleMoveResult;
  nav: NavGrid;
  [key: string]: any;
}

export type PropSizeSpec = [number, number, number, ...any[]];

export type PropFactory = (ctx: GameContext, opts?: Record<string, any>) => THREE.Object3D;

export interface PropsModule {
  names: () => string[];
  has(name: string): boolean;
  build(name: string, opts?: Record<string, any>): THREE.Group;
  make?(name: string, opts?: Record<string, any>): THREE.Object3D;
  sizeOf?(name: string): PropSizeSpec | null;
}

export interface ObjectiveSpec {
  id: string;
  label: string;
  pos: THREE.Vector3;
  object?: THREE.Object3D;
}

export interface EnemySpawnSpec {
  type: string;
  pos: THREE.Vector3;
  [key: string]: any;
}

export interface CinematicWaypoint {
  pos: [number, number, number];
  look: [number, number, number];
}

export interface LevelModule {
  stub?: boolean;
  playerStart: { pos: THREE.Vector3; yaw: number };
  objectives: ObjectiveSpec[];
  enemySpawns: EnemySpawnSpec[];
  zones: any[];
  interiorBoxes: Array<{ min: THREE.Vector3; max: THREE.Vector3 }>;
  cinematicPath: CinematicWaypoint[];
  extraction: { pos: THREE.Vector3; radius: number };
  groundSurfaceAt(x: number, z: number): string;
  update(dt: number): void;
  [key: string]: any;
}

export interface BackdropModule {
  stub?: boolean;
  update(dt: number): void;
  [key: string]: any;
}

export interface GroundModule {
  stub?: boolean;
  update(dt: number): void;
  wetnessAt(x: number, z: number): number;
  isPuddle(x: number, z: number): boolean;
  [key: string]: any;
}

export interface FxModule {
  stub?: boolean;
  update(dt: number): void;
  muzzleFlash(...args: any[]): void;
  tracer(...args: any[]): void;
  impact(...args: any[]): void;
  sparks(pos: THREE.Vector3, normal?: THREE.Vector3, count?: number): void;
  smoke(...args: any[]): void;
  explosion(pos: THREE.Vector3, size?: number): void;
  debris(
    pos: THREE.Vector3,
    opts?: {
      color?: THREE.ColorRepresentation | [number, number, number];
      mat?: string | THREE.MeshStandardMaterial;
      size?: number;
      speed?: number;
      count?: number;
      normal?: THREE.Vector3;
      spread?: number;
    },
  ): void;
  shell(...args: any[]): void;
  decal(...args: any[]): void;
  dust(...args: any[]): void;
  clear(): void;
  splash(...args: any[]): void;
  addEmitter(...args: any[]): { stop(): void; setPos(p: THREE.Vector3): void };
  [key: string]: any;
}

export type InputMode = 'lock' | 'drag' | 'touch';

export interface InputModule {
  move: { x: number; y: number };
  look: { dx: number; dy: number };
  fire: boolean;
  ads: boolean;
  sprint: boolean;
  crouch: boolean;
  locked: boolean;
  touch: boolean;
  gamepad?: boolean;
  sensitivity: number;
  invertY?: boolean;
  mode?: InputMode;
  down(action: string): boolean;
  pressed(action: string): boolean;
  update(dt: number): void;
  endFrame(): void;
  requestLock(): void;
  exitLock(): void;
  setGameplay?(active: boolean): void;
  setPrompt?(visible: boolean): void;
  onModeChange?(handler: (mode: InputMode) => void): void;
  describeMode?(): string;
}

export interface PlayerTuning {
  walk: number;
  sprint: number;
  crouch: number;
  ads: number;
  accelGround: number;
  decelGround: number;
  accelAir: number;
  gravity: number;
  jumpApex: number;
  coyote: number;
  jumpBuffer: number;
  standHeight: number;
  crouchHeight: number;
  eyeRate: number;
  stride: { walk: number; sprint: number; crouch: number };
  bobY: number;
  bobX: number;
  bobSprint: number;
  bobAds: number;
  rollStrafe: number;
  landDip: number;
  landDipMax: number;
  fovSprint: number;
  fovAds: number;
  adsLook: number;
  regenDelay: number;
  regenRate: number;
  recoilKeep: number;
  recoilApply: number;
  recoilRecover: number;
  recoilHold: number;
  shakeDecay: number;
  shakePitch: number;
  shakeYaw: number;
  shakeRoll: number;
  pitchLimit: number;
}

export interface PlayerModule {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  pitch: number;
  health: number;
  maxHealth: number;
  alive: boolean;
  onGround: boolean;
  sprinting: boolean;
  crouching: boolean;
  ads: number;
  speed: number;
  eye: THREE.Vector3;
  forward: THREE.Vector3;
  enabled: boolean;
  invulnerable?: boolean;
  baseFov?: number;
  hurtPulse?: number;
  lookScale?: number;
  lastSafe?: THREE.Vector3;
  tuning?: PlayerTuning;
  reset(start?: { pos: THREE.Vector3; yaw?: number }): void;
  damage(amount: number, fromPos?: THREE.Vector3 | null): void;
  heal(amount: number): void;
  addRecoil(pitchDelta?: number, yawDelta?: number): void;
  addShake(amount?: number): void;
  setFov?(fov: number): void;
  update(dt: number): void;
}

export interface CombatStats {
  shots: number;
  hits: number;
  kills: number;
}

export interface ShotResult {
  point: THREE.Vector3;
  normal: THREE.Vector3;
  dist: number;
  surface: string;
  box?: CollisionBox | null;
  enemy: EnemyInstance | null;
  part?: string;
  dir: THREE.Vector3;
  from: 'player' | 'enemy';
  killed?: boolean;
}

export interface CombatModule {
  stats: CombatStats;
  reset(): void;
  playerShot(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    opts?: { damage?: number; range?: number; impulse?: number }
  ): ShotResult | null;
  enemyShot(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    opts?: { damage?: number; range?: number }
  ): boolean;
  explode(center: THREE.Vector3, radius?: number, damage?: number, source?: string): void;
}

export interface WeaponModule {
  stub?: boolean;
  ammo: number;
  magSize: number;
  reserve: number;
  state: string;
  name: string;
  ads: number;
  spread: number;
  update(dt: number): void;
  reset(): void;
  setVisible(visible: boolean): void;
  setWetness?(wet: number): void;
  [key: string]: any;
}

export interface EnemyInstance {
  type?: string;
  alive: boolean;
  pos: THREE.Vector3;
  damage(amount: number, point: THREE.Vector3, dir: THREE.Vector3, part: string): boolean;
  [key: string]: any;
}

export interface EnemyRaycastHit {
  enemy: EnemyInstance;
  part: string;
  dist: number;
  point: THREE.Vector3;
  normal: THREE.Vector3 | null;
}

export interface EnemiesModule {
  stub?: boolean;
  list: EnemyInstance[];
  update(dt: number): void;
  spawn(type: string, pos: THREE.Vector3, opts?: Record<string, any>): EnemyInstance | null;
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist?: number): EnemyRaycastHit | null;
  aliveCount(): number;
  clear(): void;
  alert(pos: THREE.Vector3, radius?: number): void;
  [key: string]: any;
}

export interface AudioLoopHandle {
  setPos(pos: THREE.Vector3 | { x: number; y: number; z: number } | [number, number, number]): void;
  setGain(gain: number): void;
  setPitch(pitch: number): void;
  stop(fadeSeconds?: number): void;
}

export interface AudioModule {
  stub?: boolean;
  silent?: boolean;
  update(dt: number): void;
  resume(): void;
  play(name: string, opts?: Record<string, any>): void;
  loop(name: string, opts?: Record<string, any>): AudioLoopHandle;
  setIntensity(intensity: number): void;
  setInterior(interior: number): void;
  setVolume(volume: number): void;
  setPaused(paused: boolean): void;
  [key: string]: any;
}

export interface HudMarker {
  id: string;
  short?: string;
  label?: string;
  pos: THREE.Vector3;
  kind?: string;
}

export interface HudModule {
  stub?: boolean;
  root?: HTMLElement;
  update(dt: number): void;
  show(visible: boolean): void;
  setObjective(text: string): void;
  message(text: string, secs?: number): void;
  hitmarker(kind?: string): void;
  setRelays?(done: number, total: number): void;
  setMarkers?(markers: HudMarker[]): void;
  setPrompt?(label: string | null, progress?: number): void;
  radio?(text: string, secs?: number): void;
  clearRadio?(): void;
  warn?(text: string, secs?: number): void;
  feed?(html: string): { el: HTMLElement; life: number; weak: boolean };
  reset?(): void;
}

export interface UserSettings {
  quality: 'auto' | 'low' | 'medium' | 'high' | 'ultra';
  sens: number;
  invertY: boolean;
  volume: number;
  fov: number;
  lang?: LangSetting;
}

export interface MenuCallbacks {
  deploy?: (ev?: Event) => void;
  resume?: (ev?: Event) => void;
  restart?: (ev?: Event) => void;
  retry?: (ev?: Event) => void;
  redeploy?: (ev?: Event) => void;
  [key: string]: ((ev?: Event) => void) | undefined;
}

export interface MenusModule {
  root: HTMLElement;
  settings: UserSettings;
  fmtTime(secs: number): string;
  readonly screen: string;
  readonly panelOpen: boolean;
  closePanel(): boolean;
  show(screen: string): void;
  locationCard(on: boolean): void;
  setLookMode(text: string): void;
  setDead(info: { time: number; relays: number; total: number }): void;
  setDebrief(info: { time: number; accuracy: number | null; kills: number; retries: number; rating: string }): void;
  applySettings(changedKey?: string): void;
}

export type GameState = 'title' | 'intro' | 'playing' | 'paused' | 'dead' | 'complete' | 'showcase';

export interface GameFlowConfig {
  introSeconds: number;
  retryIntroSeconds: number;
  interactRange: number;
  interactFacing: number;
  cutSeconds: number;
  patrol: Record<string, number>;
  waves: Array<{ gull: number; hound: number }>;
  maxAlive: number;
  spawnStagger: number;
  spawnFar: number;
  pursuitEvery: number;
  pursuitMinAlive: number;
  pursuitExtra: number;
  titleSpeed: number;
  titleFov: number;
}

export interface GameModule {
  state: GameState;
  flow?: GameFlowConfig;
  run?: Record<string, any>;
  menus?: MenusModule;
  start(opts?: { skipIntro?: boolean; quick?: boolean }): void;
  pause?(): void;
  resume?(): void;
  update(dt: number): boolean;
  debugCut?(): void;
}

export interface ShowcaseResult {
  cam?: [number, number, number];
  target?: [number, number, number];
  update?: (dt: number) => void;
  [key: string]: any;
}

export interface MenuContentConfig {
  settingsStorageKey: string;
  defaultSettings: UserSettings;
  qualityChoices: ReadonlyArray<Exclude<UserSettings['quality'], 'auto'>>;
  keyboardLegendHtml?: string;
  touchLegendHtml?: string;
  buildMenuMarkup: (locale: LocaleId) => string;
}

export interface AudioCatalogBundle {
  catalog: Record<string, any>;
  aliases: Record<string, string>;
  renderSync: (name: string, variant?: number, srOverride?: number) => any;
  renderStepped: (name: string, variant?: number, srOverride?: number) => { step(): any } | null;
  priorityOrder: readonly string[];
  musicLayers: readonly string[];
  deferredSounds: ReadonlySet<string>;
  impactBySurface: Readonly<Record<string, string>>;
  stepBySurface: Readonly<Record<string, string>>;
}

export interface ShowcaseRegistryEntry {
  create: (ctx: GameContext) => Promise<any> | any;
  showcase: (ctx: GameContext) => Promise<ShowcaseResult> | ShowcaseResult;
}

export interface GameModuleFactories {
  createLevel: (ctx: GameContext) => Promise<LevelModule> | LevelModule;
  createBackdrop: (ctx: GameContext) => Promise<BackdropModule> | BackdropModule;
  createGround: (ctx: GameContext) => Promise<GroundModule> | GroundModule;
  createProps: (ctx: GameContext) => PropsModule;
  createWeapon: (ctx: GameContext) => Promise<WeaponModule> | WeaponModule;
  createEnemies: (ctx: GameContext) => Promise<EnemiesModule> | EnemiesModule;
  createAudio: (ctx: GameContext) => Promise<AudioModule>;
  createGame: (ctx: GameContext) => GameModule;
}

export interface GameDefinition {
  id: string;
  name: string;
  localizedNames?: Partial<Record<LocaleId, string>>;
  defaultSurface?: string;
  wetnessControl?: { outdoor?: number; indoor?: number };
  bootSteps?: {
    level?: string;
    backdrop?: string;
    ground?: string;
    fx?: string;
    weapon?: string;
    enemies?: string;
    ready?: string;
  };
  bootStepsByLocale?: Partial<Record<LocaleId, GameDefinition['bootSteps']>>;
  showcases: Record<string, ShowcaseRegistryEntry>;
  modules: GameModuleFactories;
}

export interface GameContext {
  THREE: typeof THREE;
  params: Record<string, string>;
  i18n: I18nService;
  events: EventBus;
  rng: Rng;
  time: { t: number; dt: number; frame: number; real: number };
  quality: QualityPreset;
  showcase: string | null;
  showcaseInfo?: ShowcaseResult;
  render: RenderModule;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  viewCamera: THREE.PerspectiveCamera;
  mats: MaterialsModule;
  physics: PhysicsModule;
  props: PropsModule;
  input: InputModule;
  level: LevelModule;
  backdrop: BackdropModule;
  ground: GroundModule;
  fx: FxModule;
  audio: AudioModule;
  player: PlayerModule;
  combat: CombatModule;
  weapon: WeaponModule;
  enemies: EnemiesModule;
  hud: HudModule;
  game: GameModule;
  bench?: { frame(dt: number): void };
}
