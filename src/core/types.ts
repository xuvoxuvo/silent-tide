/**
 * Core engine type contracts for Vein Breaker / Saltline modular runtime.
 * 核心引擎类型契约：统一描述上下文 ctx、事件总线、渲染管线、材质、物理、场景与特效接口。
 */

import type * as THREE from 'three';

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

export interface PhysicsModule {
  boxes: CollisionBox[];
  bounds: { min: THREE.Vector3; max: THREE.Vector3 };
  addBox(min: THREE.Vector3 | number[], max: THREE.Vector3 | number[], opts?: Record<string, any>): CollisionBox;
  removeBox(box: CollisionBox): void;
  build(): void;
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist?: number): RaycastHit | null;
  lineOfSight(a: THREE.Vector3, b: THREE.Vector3): boolean;
  movePlayer?(pos: THREE.Vector3, vel: THREE.Vector3, radius: number, height: number, dt: number): { onGround: boolean; surface: string };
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
  sparks(...args: any[]): void;
  smoke(...args: any[]): void;
  explosion(...args: any[]): void;
  debris(...args: any[]): void;
  shell(...args: any[]): void;
  decal(...args: any[]): void;
  dust(...args: any[]): void;
  clear(): void;
  splash(...args: any[]): void;
  addEmitter(...args: any[]): { stop(): void; setPos(p: THREE.Vector3): void };
  [key: string]: any;
}

export interface ShowcaseResult {
  cam?: [number, number, number];
  target?: [number, number, number];
  update?: (dt: number) => void;
  [key: string]: any;
}

export interface GameContext {
  THREE: typeof THREE;
  params: Record<string, string>;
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
  input: any;
  level: LevelModule;
  backdrop: BackdropModule;
  ground: GroundModule;
  fx: FxModule;
  audio: any;
  player: any;
  combat: any;
  weapon: any;
  enemies: any;
  hud: any;
  game: any;
  bench?: { frame(dt: number): void };
}
