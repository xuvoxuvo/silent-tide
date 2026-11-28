/**
 * GPU-baked PBR material registry, MRT height-to-normal pipeline, decal/label cache, and ?show=mats gallery.
 * GPU 烘焙 PBR 材质注册表、MRT 高度转法线管线、贴花与标签缓存以及材质展台。
 */

import * as THREE from 'three';
import type { GameContext, MaterialOptions, MaterialsModule, ShowcaseResult } from '../core/types.js';
import {
  BAKER_COMMON_GLSL,
  BAKER_MAIN_GLSL,
  BAKER_VERTEX_SHADER,
  LINEAR_COPY_SHADER,
  NORMAL_FROM_HEIGHT_SHADER,
  SURFACE_SHADERS,
} from './baker-glsl.js';
import { createDecalFactory } from './decals.js';
import { applyPatch } from './surface-patch.js';

export interface TextureSetSpec {
  fn: string;
  size: number;
  tile: number | [number, number];
  bump: number;
  hero?: boolean;
  p?: number[];
  seed?: number;
}

export const TEXTURE_SET_SPECS: Record<string, TextureSetSpec> = {
  asphalt: { fn: 'asphalt', size: 1, tile: 2, bump: 1.6, hero: true },
  concrete: { fn: 'concrete', size: 1, tile: 3, bump: 2.5 },
  brick: { fn: 'brick', size: 0.5, tile: 1.8, bump: 6 },
  epoxy: { fn: 'epoxy', size: 0.5, tile: 4, bump: 3 },
  paint: { fn: 'paint', size: 1, tile: 2.5, bump: 2.5, p: [0.5] },
  hull: { fn: 'hull', size: 0.5, tile: 4, bump: 12 },
  galv: { fn: 'galv', size: 0.5, tile: 1, bump: 0.8 },
  metal: { fn: 'metal', size: 0.5, tile: 1, bump: 0.5, p: [1] },
  brushed: { fn: 'brushed', size: 0.5, tile: 0.5, bump: 0.4 },
  rust: { fn: 'rust', size: 0.5, tile: 1.2, bump: 3 },
  diamond: { fn: 'diamond', size: 0.5, tile: 0.5, bump: 2 },
  corrugated: { fn: 'corrugated', size: 0.5, tile: [0.762, 2.286], bump: 19 },
  chainlink: { fn: 'chainlink', size: 0.5, tile: 0.5, bump: 5 },
  hazard: { fn: 'hazard', size: 0.5, tile: 1, bump: 2.5 },
  gunmetal: { fn: 'gunmetal', size: 0.5, tile: 0.25, bump: 0.3, p: [0.6] },
  anodized: { fn: 'gunmetal', size: 0.5, tile: 0.25, bump: 0.25, p: [0.2], seed: 11 },
  polymer: { fn: 'polymer', size: 0.25, tile: 0.1, bump: 0.4 },
  carbon: { fn: 'carbon', size: 0.25, tile: 0.05, bump: 0.5 },
  fabric: { fn: 'fabric', size: 0.25, tile: 0.05, bump: 0.4 },
  armor: { fn: 'armor', size: 0.5, tile: 0.5, bump: 0.8 },
  wood: { fn: 'wood', size: 0.5, tile: 1.2, bump: 2.6 },
  plastic: { fn: 'plastic', size: 0.5, tile: 1, bump: 1 },
  tarp: { fn: 'tarp', size: 0.5, tile: 1.5, bump: 20 },
  cardboard: { fn: 'cardboard', size: 0.5, tile: 1, bump: 0.8 },
  rope: { fn: 'rope', size: 0.25, tile: 0.1, bump: 4 },
  tire: { fn: 'tire', size: 0.5, tile: [0.5, 0.3], bump: 7 },
  glass: { fn: 'glass', size: 0.5, tile: 1.5, bump: 1.5, p: [0.3] },
  glass_dirty: { fn: 'glass', size: 0.5, tile: 1.5, bump: 1.5, p: [1], seed: 40 },
  water: { fn: 'water', size: 0.25, tile: 4, bump: 30 },
};

export interface MaterialRecipe {
  set: string;
  tint: number;
  color: number;
  rough: number;
  metal: number;
  wet: [number, number, number, number];
  macro: [number, number, number, number];
  nrm: number;
  alphaCut?: boolean;
  side?: number;
  transparent?: boolean;
}

const WET_DEFAULT: [number, number, number, number] = [0.42, 0.38, 0.5, 0];
const WET_PAINT: [number, number, number, number] = [0.05, 0.62, 0.65, 0.7];
const WET_METAL: [number, number, number, number] = [0, 0.7, 0.55, 0.5];
const WET_RUST: [number, number, number, number] = [0.3, 0.6, 0.55, 0];
const WET_PLASTIC: [number, number, number, number] = [0.08, 0.62, 0.6, 0.5];
const WET_WOOD: [number, number, number, number] = [0.4, 0.5, 0.6, 0];
const WET_NONE: [number, number, number, number] = [0, 1, 0, 0];
const MACRO_ARCH: [number, number, number, number] = [0.22, 0.12, 0.35, 0.35];
const MACRO_DEFAULT: [number, number, number, number] = [0.14, 0.1, 0.8, 0.2];
const MACRO_SMALL: [number, number, number, number] = [0.07, 0.06, 3, 0];
const MACRO_NONE: [number, number, number, number] = [0, 0, 1, 0];

const recipe = (set: string, over: Partial<MaterialRecipe> = {}): MaterialRecipe => ({
  set,
  tint: 0,
  color: 0xffffff,
  rough: 1,
  metal: 1,
  wet: WET_DEFAULT,
  macro: MACRO_DEFAULT,
  nrm: 1,
  ...over,
});

const paintRecipe = (color: number): MaterialRecipe =>
  recipe('paint', {
    tint: 1,
    color,
    wet: WET_PAINT,
    macro: [0.2, 0.16, 0.4, 0.45],
  });

export const MATERIAL_RECIPES: Record<string, MaterialRecipe> = {
  asphalt: recipe('asphalt', { wet: [0.45, 0.3, 0.5, 0], macro: MACRO_ARCH }),
  concrete: recipe('concrete', { macro: MACRO_ARCH }),
  concrete_dirty: recipe('concrete', { color: 0xcfc6b6, macro: [0.3, 0.15, 0.35, 0.9] }),
  concrete_painted: recipe('concrete', {
    tint: 2,
    color: 0x8e9296,
    rough: 0.9,
    wet: [0.15, 0.55, 0.6, 0.3],
    macro: [0.14, 0.1, 0.5, 0.3],
  }),
  brick: recipe('brick'),
  floor_epoxy: recipe('epoxy', { wet: [0.04, 0.75, 0.4, 0], macro: [0.12, 0.2, 0.45, 0.25] }),
  paint_red: paintRecipe(0x7d2219),
  paint_blue: paintRecipe(0x1f3f66),
  paint_green: paintRecipe(0x2c5a44),
  paint_yellow: paintRecipe(0xb98a1c),
  paint_orange: paintRecipe(0xb3521a),
  paint_white: paintRecipe(0xb9bbb6),
  paint_grey: paintRecipe(0x5a6068),
  paint_teal: paintRecipe(0x1f5d63),
  steel_galv: recipe('galv', { wet: WET_METAL }),
  steel_dark: recipe('metal', { tint: 1, color: 0x3d4146, rough: 1.15, wet: WET_METAL }),
  steel_worn: recipe('metal', { tint: 1, color: 0x8a8e92, rough: 0.9, wet: WET_METAL }),
  steel_bare: recipe('brushed', { tint: 1, color: 0xb4b8bb, wet: WET_METAL, macro: MACRO_SMALL }),
  steel_rust: recipe('rust', { wet: WET_RUST }),
  diamond_plate: recipe('diamond', { wet: WET_METAL }),
  corrugated_roof: recipe('corrugated', { wet: WET_METAL }),
  chainlink: recipe('chainlink', { tint: 3, alphaCut: true, side: 2, wet: WET_NONE, macro: MACRO_NONE }),
  aluminium: recipe('brushed', { tint: 1, color: 0xc4c8cb, rough: 1.15, wet: WET_METAL, macro: MACRO_SMALL }),
  brass: recipe('brushed', { tint: 1, color: 0xc29a45, rough: 0.9, wet: WET_METAL, macro: [0.1, 0.08, 20, 0] }),
  hazard_stripes: recipe('hazard', { wet: WET_PAINT }),
  gunmetal: recipe('gunmetal', { tint: 1, color: 0x2a2d31, wet: [0, 0.75, 0.6, 0.5], macro: [0.08, 0.06, 6, 0] }),
  anodized_black: recipe('anodized', {
    tint: 1,
    color: 0x121416,
    rough: 0.72,
    metal: 0.9,
    wet: [0, 0.75, 0.6, 0.5],
    macro: [0.06, 0.05, 6, 0],
  }),
  polymer_black: recipe('polymer', { tint: 1, color: 0x17181a, wet: [0, 0.7, 0.6, 0.5], macro: [0.06, 0.06, 6, 0] }),
  polymer_tan: recipe('polymer', { tint: 1, color: 0x6f6048, wet: [0, 0.7, 0.6, 0.5], macro: [0.06, 0.06, 6, 0] }),
  rubber: recipe('polymer', { tint: 1, color: 0x101010, rough: 1.4, wet: [0.05, 0.6, 0.6, 0.4], macro: [0.06, 0.06, 6, 0] }),
  carbon: recipe('carbon', { wet: [0, 0.8, 0.6, 0.5], macro: [0.05, 0.05, 6, 0] }),
  glove_fabric: recipe('fabric', { tint: 1, color: 0x23262a, wet: [0.3, 0.7, 0.6, 0], macro: [0.08, 0.04, 8, 0] }),
  armor_white: recipe('armor', { tint: 1, color: 0xaeb4b8, wet: WET_PAINT, macro: [0.08, 0.08, 2.5, 0.15] }),
  armor_orange: recipe('armor', { tint: 1, color: 0xc1551a, wet: WET_PAINT, macro: [0.08, 0.08, 2.5, 0.15] }),
  wood_pallet: recipe('wood', { wet: WET_WOOD, macro: [0.2, 0.1, 0.9, 0.4] }),
  wood_dark: recipe('wood', { color: 0x8a786a, wet: WET_WOOD, macro: [0.2, 0.1, 0.9, 0.4] }),
  plastic_blue: recipe('plastic', { tint: 1, color: 0x1d4c86, wet: WET_PLASTIC }),
  plastic_red: recipe('plastic', { tint: 1, color: 0x8e1f1a, wet: WET_PLASTIC }),
  plastic_grey: recipe('plastic', { tint: 1, color: 0x4b4f54, wet: WET_PLASTIC }),
  tarp: recipe('tarp', { tint: 1, color: 0x3b4a3a, wet: WET_PLASTIC, macro: [0.1, 0.1, 1.2, 0.2] }),
  cardboard: recipe('cardboard', { wet: [0.4, 0.75, 0.6, 0] }),
  rope: recipe('rope', { macro: MACRO_SMALL }),
  tire: recipe('tire', { wet: [0.1, 0.6, 0.6, 0.3], macro: MACRO_SMALL }),
  glass: recipe('glass', { tint: 3, transparent: true, wet: WET_NONE, macro: MACRO_NONE }),
  glass_dirty: recipe('glass_dirty', { tint: 3, transparent: true, wet: WET_NONE, macro: MACRO_NONE }),
  hull_paint: recipe('hull', { tint: 1, color: 0x1b222b, wet: WET_PAINT, macro: MACRO_ARCH }),
  hull_red: recipe('hull', { tint: 1, color: 0x5f1f18, wet: WET_PAINT, macro: MACRO_ARCH }),
  water_dark: recipe('water', { wet: WET_NONE, macro: MACRO_NONE }),
};

const FALLBACK_RECIPE = recipe('metal', { tint: 1, color: 0x7a7d80, wet: WET_METAL });

interface BakedTextureSet {
  key: string;
  albedo: THREE.Texture;
  orm: THREE.Texture;
  normal: THREE.Texture;
  tile: [number, number];
  size: number;
  targets: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
}

/** Initialize the procedural PBR material baker, patch injector, and decal/label generator. */
export async function createMaterials(ctx: GameContext): Promise<MaterialsModule> {
  const renderer = ctx.renderer || ctx.render!.renderer;
  const params = ctx.params || {};
  const requestedTex = +(params.tex || 0) || ctx.quality?.tex || 1024;
  const baseTex = Math.min(requestedTex, 1024);
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);

  const uniforms: { wet: THREE.IUniform<number> } = {
    wet: { value: params.wet !== undefined ? +params.wet : 1 },
  };
  const stats = { sets: 0, bytes: 0, ms: 0 };

  const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadScene = new THREE.Scene();
  const quadMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quadMesh.frustumCulled = false;
  quadScene.add(quadMesh);

  const mrtScratch = new Map<number, THREE.WebGLRenderTarget>();
  const bakeShaders = new Map<string, THREE.RawShaderMaterial>();
  const bakedSets = new Map<string, BakedTextureSet>();
  let lastBakeTime = 0;

  let helperMats: { normal: THREE.RawShaderMaterial; copy: THREE.RawShaderMaterial } | null = null;
  const makeBakerMat = (frag: string, u: Record<string, THREE.IUniform>): THREE.RawShaderMaterial =>
    new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: BAKER_VERTEX_SHADER,
      fragmentShader: frag,
      uniforms: u,
      depthTest: false,
      depthWrite: false,
    });

  function getHelperMats() {
    if (!helperMats) {
      helperMats = {
        normal: makeBakerMat(NORMAL_FROM_HEIGHT_SHADER, {
          tH: { value: null },
          uK: { value: new THREE.Vector2() },
          uTexel: { value: 0 },
        }),
        copy: makeBakerMat(LINEAR_COPY_SHADER, {
          tA: { value: null },
          uSq: { value: 0 },
        }),
      };
    }
    return helperMats;
  }

  function renderQuad(target: THREE.WebGLRenderTarget, mat: THREE.Material): void {
    quadMesh.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, orthoCam);
  }

  function makeMapTarget(size: number, isColor: boolean): THREE.WebGLRenderTarget {
    const rt = new THREE.WebGLRenderTarget(size, size, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy,
      colorSpace: isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace,
    });
    stats.bytes += size * size * 4 * 1.34;
    return rt;
  }

  function resolveTexSize(spec: TextureSetSpec): number {
    let size = Math.round(baseTex * spec.size);
    if (spec.hero && requestedTex >= 2048) size = 2048;
    return Math.max(32, size);
  }

  function bakeTextureSet(setName: string): BakedTextureSet {
    const cached = bakedSets.get(setName);
    if (cached) return cached;

    const spec = TEXTURE_SET_SPECS[setName];
    const t0 = performance.now();
    const size = resolveTexSize(spec);
    const tile: [number, number] = Array.isArray(spec.tile) ? spec.tile : [spec.tile, spec.tile];

    let mrt = mrtScratch.get(size);
    if (!mrt) {
      mrt = new THREE.WebGLRenderTarget(size, size, {
        count: 3,
        depthBuffer: false,
        generateMipmaps: false,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
      });
      mrtScratch.set(size, mrt);
    }

    let surfMat = bakeShaders.get(spec.fn);
    if (!surfMat) {
      surfMat = makeBakerMat(BAKER_COMMON_GLSL + SURFACE_SHADERS[spec.fn] + BAKER_MAIN_GLSL, {
        uP: { value: new THREE.Vector4() },
        uSeed: { value: 0 },
        uTexel: { value: 0 },
      });
      bakeShaders.set(spec.fn, surfMat);
    }

    const p = spec.p || [];
    surfMat.uniforms.uP.value.set(p[0] || 0, p[1] || 0, p[2] || 0, p[3] || 0);
    surfMat.uniforms.uSeed.value = spec.seed || 0;
    surfMat.uniforms.uTexel.value = 1 / size;

    const helpers = getHelperMats();
    const prevTarget = renderer.getRenderTarget();
    const prevClear = renderer.autoClear;
    const prevXr = renderer.xr.enabled;
    const prevShadowAuto = renderer.shadowMap.autoUpdate;

    renderer.autoClear = true;
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    renderQuad(mrt, surfMat);

    const albedoRt = makeMapTarget(size, true);
    const ormRt = makeMapTarget(size, false);
    const normalRt = makeMapTarget(size, false);

    helpers.copy.uniforms.tA.value = mrt.textures[0];
    helpers.copy.uniforms.uSq.value = 1;
    renderQuad(albedoRt, helpers.copy);

    helpers.copy.uniforms.tA.value = mrt.textures[1];
    helpers.copy.uniforms.uSq.value = 0;
    renderQuad(ormRt, helpers.copy);

    helpers.normal.uniforms.tH.value = mrt.textures[2];
    helpers.normal.uniforms.uTexel.value = 1 / size;
    helpers.normal.uniforms.uK.value.set((spec.bump * 0.001 * size) / tile[0], (spec.bump * 0.001 * size) / tile[1]);
    renderQuad(normalRt, helpers.normal);

    renderer.setRenderTarget(prevTarget);
    renderer.autoClear = prevClear;
    renderer.xr.enabled = prevXr;
    renderer.shadowMap.autoUpdate = prevShadowAuto;

    for (const rt of [albedoRt, ormRt, normalRt]) {
      rt.texture.repeat.set(1 / tile[0], 1 / tile[1]);
      rt.texture.name = 'sl_' + setName;
    }

    const built: BakedTextureSet = {
      key: setName,
      albedo: albedoRt.texture,
      orm: ormRt.texture,
      normal: normalRt.texture,
      tile,
      size,
      targets: [albedoRt, ormRt, normalRt],
    };
    bakedSets.set(setName, built);
    stats.sets++;
    stats.ms += performance.now() - t0;
    lastBakeTime = performance.now();
    return built;
  }

  function flushScratch(): void {
    for (const rt of mrtScratch.values()) rt.dispose();
    mrtScratch.clear();
    for (const mat of bakeShaders.values()) mat.dispose();
    bakeShaders.clear();
  }

  const matCache = new Map<string, THREE.Material>();
  const warnedMissing = new Set<string>();

  function get(name: string, opts: MaterialOptions = {}): THREE.MeshStandardMaterial {
    const key =
      name +
      '|' +
      (opts.vertexColors ? 'v' : '') +
      (opts.triplanar ? 't' + (opts.scale || 1) : '') +
      (opts.doubleSide ? 'd' : '') +
      (opts.interior ? 'i' : '') +
      (opts.color !== undefined ? 'c' + opts.color : '');
    const cached = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
    if (cached) return cached;

    let rec = MATERIAL_RECIPES[name];
    if (!rec) {
      if (!warnedMissing.has(name)) {
        warnedMissing.add(name);
        console.warn(`[mats] unknown material "${name}" — using fallback`);
      }
      rec = FALLBACK_RECIPE;
    }

    let texSet: BakedTextureSet;
    try {
      texSet = bakeTextureSet(rec.set);
    } catch (err) {
      if (!warnedMissing.has('gen:' + rec.set)) {
        warnedMissing.add('gen:' + rec.set);
        console.error(`[mats] texture set "${rec.set}" failed: ${(err as Error)?.message || err}`);
      }
      const fallbackMat = new THREE.MeshStandardMaterial({
        color: opts.color !== undefined ? opts.color : rec.tint ? rec.color : 0x808080,
        roughness: 0.6,
        metalness: 0,
        vertexColors: !!opts.vertexColors,
      });
      fallbackMat.name = name;
      matCache.set(key, fallbackMat);
      return fallbackMat;
    }

    const triplanar = !!opts.triplanar;
    const enableFx = !rec.transparent && !rec.alphaCut;
    const mat = new THREE.MeshStandardMaterial({
      map: texSet.albedo,
      normalMap: texSet.normal,
      roughnessMap: texSet.orm,
      metalnessMap: texSet.orm,
      aoMap: texSet.orm,
      color: opts.color !== undefined ? opts.color : rec.color,
      roughness: rec.rough,
      metalness: rec.metal,
      vertexColors: !!opts.vertexColors,
    });
    mat.normalScale.set(rec.nrm, rec.nrm);
    mat.name = name;
    if (opts.doubleSide || rec.side === 2) mat.side = THREE.DoubleSide;
    if (rec.transparent) {
      mat.transparent = true;
      mat.depthWrite = false;
      mat.envMapIntensity = 1.4;
    }
    if (rec.alphaCut) mat.alphaTest = 0.5;

    const matWithDefines = mat as THREE.MeshStandardMaterial & { defines?: Record<string, string | number> };
    const defines: Record<string, string | number> = {
      ...matWithDefines.defines,
      SL_TINT: rec.tint,
    };
    if (triplanar) defines.SL_TRIPLANAR = '';
    if (enableFx) defines.SL_FX = '';
    if (rec.alphaCut && !triplanar) defines.SL_ACUT = '';
    matWithDefines.defines = defines;

    const slUniforms: Record<string, THREE.IUniform> = {
      uSlWet: uniforms.wet,
      uSlWetP: { value: new THREE.Vector4(...rec.wet) },
      uSlMacro: { value: new THREE.Vector4(...rec.macro) },
      uSlUv: { value: new THREE.Vector3(1, 1, triplanar ? (opts.scale || 1) / texSet.tile[0] : TEXTURE_SET_SPECS[rec.set].size) },
      uSlX: { value: new THREE.Vector2(opts.interior ? 0.12 : 1, 0) },
    };
    mat.userData.sl = slUniforms;
    mat.userData.set = texSet.key;
    mat.userData.tile = texSet.tile;
    if (opts.interior) mat.userData.interior = true;
    mat.onBeforeCompile = (shader) => applyPatch(shader, slUniforms);

    const cacheKey = 'sl2|' + rec.tint + (triplanar ? 't' : '') + (enableFx ? 'f' : '') + (rec.alphaCut ? 'a' : '');
    mat.customProgramCacheKey = () => cacheKey;
    matCache.set(key, mat);
    return mat;
  }

  function emissive(color: number | string | THREE.Color = 0xffffff, intensity = 4): THREE.MeshBasicMaterial {
    const key = 'em|' + color + '|' + intensity;
    const cached = matCache.get(key) as THREE.MeshBasicMaterial | undefined;
    if (cached) return cached;
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      toneMapped: true,
    });
    mat.name = 'emissive';
    matCache.set(key, mat);
    return mat;
  }

  const decals = createDecalFactory(anisotropy);

  return {
    get,
    emissive,
    decal: decals.decal,
    label: decals.label,
    number: decals.number,
    names: Object.keys(MATERIAL_RECIPES),
    decalNames: decals.names,
    uniforms,
    update(_dt: number) {
      if (mrtScratch.size && performance.now() - lastBakeTime > 4000) flushScratch();
    },
    prewarm(names?: string[]) {
      for (const name of names || Object.keys(MATERIAL_RECIPES)) get(name);
    },
    stats() {
      return {
        sets: stats.sets,
        textureMB: +(stats.bytes / 1048576).toFixed(1),
        genMs: +stats.ms.toFixed(0),
        decalMB: +(decals.bytes() / 1048576).toFixed(1),
      };
    },
    tileOf(name: string) {
      const rec = MATERIAL_RECIPES[name];
      return rec ? TEXTURE_SET_SPECS[rec.set].tile : 1;
    },
  };
}

const TRIPLANAR_SPHERE_MATS = new Set([
  'gunmetal',
  'anodized_black',
  'polymer_black',
  'polymer_tan',
  'rubber',
  'carbon',
  'glove_fabric',
  'armor_white',
  'armor_orange',
]);

function metricSphere(radius: number): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(radius, 48, 32);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * radius, uv.getY(i) * Math.PI * radius);
  return geo;
}

function metricPlane(w: number, h: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  return geo;
}

/** Material swatch & stencil decal showcase (?show=mats). */
export function showcase(ctx: GameContext): ShowcaseResult {
  const mats = ctx.mats;
  const group = new THREE.Group();
  ctx.scene.add(group);

  const filter = ctx.params.only ? String(ctx.params.only).split(',').filter(Boolean) : null;
  const showDecals = !filter || filter.includes('decals');
  const matNames = filter ? filter.filter((n) => n !== 'decals') : mats.names;
  const cols = filter ? Math.max(1, matNames.length) : 10;
  const spacingX = 1.9;
  const spacingZ = 3.6;

  const sphereGeo = metricSphere(0.42);
  const wallGeo = metricPlane(1.5, 1.5);
  const floorGeo = metricPlane(1.5, 1.5).rotateX(-Math.PI / 2);

  const addSample = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  matNames.forEach((name, idx) => {
    const x = ((idx % cols) - (cols - 1) / 2) * spacingX;
    const z = -Math.floor(idx / cols) * spacingZ;
    const baseMat = mats.get(name, name.startsWith('glass') || name === 'chainlink' ? { doubleSide: true } : {});
    addSample(wallGeo, baseMat, x, 0.76, z);
    addSample(floorGeo, baseMat, x, 0.012, z + 1.1);
    addSample(sphereGeo, TRIPLANAR_SPHERE_MATS.has(name) ? mats.get(name, { triplanar: true }) : baseMat, x, 0.46, z + 1.25);
  });

  let cam: [number, number, number];
  let target: [number, number, number];
  const rowSpan = cols * spacingX;
  if (filter && matNames.length) {
    cam = [0.25 * rowSpan, 1.5, 2.6 + rowSpan * 0.42];
    target = [0, 0.62, 0.5];
  } else {
    cam = [0, 9.5, 12];
    target = [0, 0, -7];
  }

  if (showDecals) {
    const wallX = filter && !matNames.length ? 0 : rowSpan / 2 + 5.5;
    const panelW = 8.4;
    const panelH = 3.3;
    addSample(metricPlane(panelW, panelH), mats.get('paint_blue'), wallX, panelH / 2, -1);
    const rightPanel = addSample(metricPlane(panelW, panelH), mats.get('concrete'), wallX, panelH / 2, -1.01);
    rightPanel.position.x += panelW;

    const decalList = mats.decalNames || [];
    let cx = -panelW / 2 + 0.25;
    let cy = panelH - 0.75;
    const rowH = 0.62;

    const placeDecal = (entry: { material: THREE.Material; aspect: number }, h: number): void => {
      const w = h * entry.aspect;
      if (cx + w > panelW * 1.5 - 0.2) return;
      if (cx < panelW / 2 && cx + w > panelW / 2 - 0.15) cx = panelW / 2 + 0.25;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), entry.material);
      mesh.position.set(wallX + cx + w / 2, cy + h / 2, -0.996);
      mesh.renderOrder = 2;
      group.add(mesh);
      cx += w + 0.14;
    };

    [decalList.slice(0, 9), decalList.slice(9, 17), decalList.slice(17)].forEach((slice, rowIdx) => {
      cx = -panelW / 2 + 0.25;
      cy = panelH - 0.75 - rowIdx * 0.78;
      slice.forEach((decalName) => placeDecal(mats.decal(decalName), rowH));
    });

    cx = -panelW / 2 + 0.25;
    cy = panelH - 0.75 - 3 * 0.78 - 0.05;
    placeDecal(mats.label('SALTLINE TERMINAL  B4-0271', { color: 'white' }), 0.3);
    placeDecal(mats.label('MAX GROSS 30480 KG', { color: 'yellow', distress: 0.6 }), 0.22);
    placeDecal(mats.label('DANGER', { color: 'red', distress: 0.2 }), 0.3);
    placeDecal(mats.label('KEEP CLEAR', { color: 'black', font: 'sans' }), 0.25);
    if (mats.number) {
      placeDecal(mats.number(4), 0.3);
      placeDecal(mats.number(7), 0.3);
    }

    if (filter && !matNames.length) {
      cam = [panelW / 2, 1.7, 7.2];
      target = [panelW / 2, 1.6, -1];
    }
  }

  if (ctx.params.wet !== undefined) mats.uniforms.wet.value = +ctx.params.wet;
  console.log('[mats] ' + JSON.stringify(mats.stats?.()));
  return { cam, target, update() {} };
}

export { createMaterials as Gg, applyPatch as h3, showcase as wA, applyPatch };
