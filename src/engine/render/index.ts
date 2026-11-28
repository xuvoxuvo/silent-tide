/**
 * WebGL2 HDR renderer, dual world/viewmodel cameras, indoor/outdoor probes, and post-processing orchestration.
 * WebGL2 HDR 渲染器、世界/视图模型双相机、室内外环境探针与后处理调度。
 */

import * as THREE from 'three';
import { LAYER_VIEW, LAYER_WORLD, PLAYER_DIMS, QUALITY_PRESETS, SUN } from '../core/config.js';
import { bevelBox, makeMesh, worldUvBox } from '../core/geometry.js';
import type {
  GameContext,
  LightPool,
  PostPipeline,
  QualityName,
  QualityPreset,
  RenderModule,
  ShowcaseResult,
} from '../core/types.js';
import { POST_MARKER } from './post-glsl.js';
import { createPostPipeline, DEFAULT_ENV_INTENSITY, INTERIOR_ENV_INTENSITY } from './post-pipeline.js';
import { fitSunShadowFrustum, patchPCSS, restoreShadowChunk, SHADOW_MARKER } from './shadow-patch.js';
import { buildSkyPmrem, createNoiseTexture, createSkyDome } from './sky-shader.js';

export async function createRenderer(ctx: GameContext): Promise<RenderModule> {
  const params = ctx.params || {};
  const canvas = document.getElementById('view') as HTMLCanvasElement;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    alpha: false,
    depth: true,
    stencil: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  renderer.setClearColor(0, 1);

  const gl = renderer.getContext();
  const shaderErrors = { post: false, shadow: false, sky: false, other: 0 };

  renderer.debug.onShaderError = (glCtx, program, vs, fs) => {
    let source = '';
    let log = '';
    try {
      source = glCtx.getShaderSource(fs) || '';
      log =
        (glCtx.getShaderInfoLog(fs) || '') +
        ' ' +
        (glCtx.getShaderInfoLog(vs) || '') +
        ' ' +
        (glCtx.getProgramInfoLog(program) || '');
    } catch {
      // Ignore context query error
    }
    let stage = 'material';
    if (source.includes(POST_MARKER)) {
      shaderErrors.post = true;
      stage = 'post pass ' + (source.match(/SALTLINE_POST (\S+)/) || [])[1];
    } else if (source.includes('SALTLINE_SKY')) {
      shaderErrors.sky = true;
      stage = 'sky';
    } else if (source.includes(SHADOW_MARKER)) {
      shaderErrors.shadow = true;
      stage = 'material (soft shadow chunk active)';
    } else {
      shaderErrors.other++;
    }
    console.error(`[render] shader error in ${stage}: ${log.trim().slice(0, 700)}`);
  };

  // World & Viewmodel dual-camera rig
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(PLAYER_DIMS.fov, 16 / 9, 0.08, 900);
  camera.layers.set(LAYER_WORLD);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  const viewCamera = new THREE.PerspectiveCamera(PLAYER_DIMS.viewFov, 16 / 9, 0.01, 10);
  viewCamera.layers.set(LAYER_VIEW);

  const noiseTex = createNoiseTexture();
  const sky = createSkyDome(noiseTex);
  scene.add(sky.mesh);

  // Directional Sun + PCSS Shadow Frustum
  const sun = new THREE.DirectionalLight(SUN.color, SUN.intensity);
  sun.name = 'sun';
  sun.castShadow = true;

  const shadowFrustum = fitSunShadowFrustum(
    sun,
    new THREE.Vector3(-41, -0.2, -33),
    new THREE.Vector3(37, 32, 31),
    new THREE.Vector3(-41, -3, -64),
    new THREE.Vector3(72, 36, 34)
  );
  const getShadowMapSize = (): number =>
    Math.min(ctx.quality.shadow || 2048, renderer.capabilities.maxTextureSize);

  sun.shadow.mapSize.set(getShadowMapSize(), getShadowMapSize());
  sun.shadow.bias = -12e-5;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 1;
  sun.shadow.autoUpdate = true;
  scene.add(sun, sun.target);

  let softShadows = false;
  try {
    softShadows = patchPCSS(shadowFrustum, {
      taps: ctx.quality.name === 'low' ? 10 : 16,
      searchTaps: 8,
    });
  } catch (err) {
    console.warn('[render] soft shadows unavailable: ' + err);
  }

  // Reusable PointLight pool (muzzle flashes + drone searchlights)
  const POOL_SIZE = 6;
  const pooledLights: THREE.PointLight[] = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    const pt = new THREE.PointLight(0xffffff, 0, 12, 2);
    pt.userData = { busy: false, ttl: 0, dur: 0, peak: 0, persistent: false };
    scene.add(pt);
    pooledLights.push(pt);
  }

  const lightPool: LightPool = {
    flash(pos, color = 0xffc880, intensity = 30, distance = 10, duration = 0.06) {
      const target =
        pooledLights.find((l) => !l.userData.busy) ||
        pooledLights
          .filter((l) => !l.userData.persistent)
          .sort((a, b) => a.userData.ttl - b.userData.ttl)[0];
      if (target) {
        target.position.copy(pos);
        target.color.set(color);
        target.distance = distance;
        target.intensity = intensity;
        Object.assign(target.userData, {
          busy: true,
          ttl: duration,
          dur: duration,
          peak: intensity,
          persistent: false,
        });
      }
    },
    acquire() {
      const target = pooledLights.find((l) => !l.userData.busy);
      if (!target) return null;
      target.userData.busy = true;
      target.userData.persistent = true;
      target.intensity = 0;
      return {
        light: target,
        release() {
          target.userData.busy = false;
          target.userData.persistent = false;
          target.intensity = 0;
        },
      };
    },
    update(dt) {
      for (const l of pooledLights) {
        const ud = l.userData;
        if (ud.busy && !ud.persistent) {
          ud.ttl -= dt;
          if (ud.ttl <= 0) {
            ud.busy = false;
            l.intensity = 0;
          } else {
            l.intensity = ud.peak * (ud.ttl / ud.dur);
          }
        }
      }
    },
  };

  // Outdoor PMREM environment capture from sky shader
  let envTarget: THREE.WebGLRenderTarget | null = null;
  try {
    envTarget = buildSkyPmrem(renderer, sky);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = DEFAULT_ENV_INTENSITY;
  } catch (err: any) {
    console.error('[render] environment capture failed: ' + (err?.stack || err));
  }

  // Main HDR render target with depth texture
  const hdrDepthTex = new THREE.DepthTexture(4, 4);
  hdrDepthTex.type = THREE.UnsignedIntType;
  hdrDepthTex.minFilter = hdrDepthTex.magFilter = THREE.NearestFilter;

  const hdrTarget = new THREE.WebGLRenderTarget(4, 4, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false,
    depthTexture: hdrDepthTex,
    samples: ctx.quality.msaa | 0,
    generateMipmaps: false,
  });

  let postPipeline: PostPipeline | null = null;
  let advanced = params.post !== '0';
  if (params.ao === '0') ctx.quality.ao = false;
  if (params.vol === '0') ctx.quality.volSteps = 0;
  if (params.bloom === '0') ctx.quality.bloom = false;
  if (params.mb === '1') ctx.quality.motionBlur = true;

  if (advanced) {
    try {
      postPipeline = createPostPipeline(renderer, ctx, { noiseTex });
    } catch (err: any) {
      advanced = false;
      console.error('[render] post chain failed to initialise, using forward fallback: ' + (err?.stack || err));
    }
  }

  const fastAdapt = Boolean(params.shot || params.show);
  let needDepthCopy = false;

  const thunderState = { t: 99, power: 0, value: 0 };
  ctx.events?.on?.('thunder', (ev: any) => {
    thunderState.t = 0;
    thunderState.power = Math.min(1, ev?.intensity || 0.6);
    const angle = Math.PI * (0.55 + Math.random() * 0.9);
    sky.material.uniforms.uFlashDir.value
      .set(Math.cos(angle), 0.35 + Math.random() * 0.3, Math.sin(angle) * (Math.random() < 0.5 ? -1 : 1))
      .normalize();
  });

  // Dynamic resolution scaler
  const dynRes = {
    scale: 1,
    enabled: !(params.shot || params.show || params.dynres === '0'),
    acc: 0,
    n: 0,
    settle: 3.5,
    upWait: 4,
    upDelay: 4,
    floorHits: 0,
  };

  function updateDynamicRes(frameMs: number): void {
    if (!dynRes.enabled || !advanced || frameMs > 1500) return;
    dynRes.settle -= frameMs / 1000;
    dynRes.upWait -= frameMs / 1000;
    if (dynRes.settle > 0) {
      dynRes.acc = 0;
      dynRes.n = 0;
      return;
    }
    dynRes.acc += frameMs;
    dynRes.n++;
    if (dynRes.n < 45 && dynRes.acc < 900) return;

    const avgMs = dynRes.acc / dynRes.n;
    dynRes.acc = 0;
    dynRes.n = 0;
    let nextScale = dynRes.scale;

    if (avgMs > 21.5 && nextScale > 0.6) {
      nextScale = avgMs > 45 ? 0.6 : Math.max(0.6, nextScale - (avgMs > 30 ? 0.2 : 0.1));
      dynRes.upDelay = Math.min(60, dynRes.upDelay * 2);
      dynRes.upWait = dynRes.upDelay;
    } else if (avgMs < 17.4 && nextScale < 1 && dynRes.upWait <= 0) {
      nextScale = Math.min(1, nextScale + 0.1);
      dynRes.upWait = 2;
    } else if (avgMs < 17.4 && nextScale >= 1) {
      dynRes.upDelay = 4;
    }

    nextScale = Math.round(nextScale * 10) / 10;
    if (nextScale <= 0.6 && avgMs > 26) {
      dynRes.floorHits++;
      const lowerMap: Partial<Record<QualityName, QualityName>> = {
        ultra: 'high',
        high: 'medium',
        medium: 'low',
      };
      const lower = lowerMap[ctx.quality.name];
      if (dynRes.floorHits >= 2 && lower && QUALITY_PRESETS[lower]) {
        dynRes.floorHits = 0;
        dynRes.scale = 0.8;
        dynRes.settle = 2;
        dynRes.upDelay = 4;
        console.log(`[render] frame time ${avgMs.toFixed(0)} ms at minimum scale: dropping quality to ${lower}`);
        try {
          api.setQuality({ ...QUALITY_PRESETS[lower] });
          ctx.events.emit('quality:auto', { name: lower });
        } catch {
          // Ignore listener failures
        }
        return;
      }
    } else {
      dynRes.floorHits = 0;
    }

    if (nextScale !== dynRes.scale) {
      dynRes.scale = nextScale;
      dynRes.settle = 1;
      api.resize();
    }
  }

  const prePasses: Array<(r: THREE.WebGLRenderer, s: THREE.Scene, c: THREE.PerspectiveCamera) => void> = [];
  const loggedOnce: Record<string, number> = {};
  const logErrorOnce = (tag: string, msg: string): void => {
    if (!loggedOnce[tag]) {
      loggedOnce[tag] = 1;
      console.error(msg);
    }
  };

  let lastStats = { calls: 0, tris: 0 };
  let frameCounter = 0;
  let prevPerfMs = 0;

  function syncViewCamera(): void {
    camera.updateMatrixWorld(true);
    viewCamera.matrixAutoUpdate = false;
    viewCamera.matrixWorldAutoUpdate = false;
    viewCamera.matrixWorld.copy(camera.matrixWorld);
    viewCamera.matrixWorldInverse.copy(viewCamera.matrixWorld).invert();
  }

  function renderForward(): void {
    if (renderer.toneMapping !== THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
    }
    renderer.toneMappingExposure = 0.6 * api.exposure * (1 - Math.min(1, Math.max(0, api.post.fade)));
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(scene, viewCamera);
  }

  function renderAdvanced(dt: number): void {
    if (renderer.toneMapping !== THREE.NoToneMapping) renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.setRenderTarget(hdrTarget);
    renderer.clear(true, true, false);

    if (ctx.quality.name === 'ultra' || params.shot || (frameCounter & 1) === 0 || !sun.shadow.map) {
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(scene, camera);

    if (needDepthCopy && postPipeline) {
      postPipeline.copyDepth(hdrDepthTex);
      renderer.setRenderTarget(hdrTarget);
    }

    // Viewmodel pass in compressed depth range [0, 0.05] to prevent clipping into walls
    gl.depthRange(0, 0.05);
    const savedIntensity = scene.environmentIntensity;
    const savedEnv = scene.environment;
    const interiorBox = api.interiorEnv && ctx.level?.interiorBoxes?.[0];
    const isInside = Boolean(
      interiorBox?.min &&
        camera.position.x > interiorBox.min.x &&
        camera.position.x < interiorBox.max.x &&
        camera.position.z > interiorBox.min.z &&
        camera.position.z < interiorBox.max.z &&
        camera.position.y < interiorBox.max.y
    );

    if (isInside) scene.environment = api.interiorEnv;
    scene.environmentIntensity =
      savedIntensity * (isInside ? INTERIOR_ENV_INTENSITY / DEFAULT_ENV_INTENSITY : 1) * (api.viewFill || 1.35);

    try {
      renderer.render(scene, viewCamera);
    } finally {
      gl.depthRange(0, 1);
      scene.environmentIntensity = savedIntensity;
      scene.environment = savedEnv;
    }

    postPipeline!.run({
      hdr: hdrTarget,
      camera,
      sun,
      dt,
      post: api.post,
      exposure: api.exposure,
      time: ctx.time ? ctx.time.t : frameCounter / 60,
      fast: fastAdapt,
      thunder: thunderState.value,
    });
    renderer.setRenderTarget(null);
    if (shaderErrors.post) throw new Error('a post shader failed to compile');
  }

  const api: RenderModule = {
    renderer,
    scene,
    camera,
    viewCamera,
    sun,
    sky: sky.mesh,
    sunDir: SUN.dir.clone(),
    lightPool,
    post: {
      damage: 0,
      lowHealth: 0,
      ads: 0,
      flash: 0,
      fade: 0,
      saturation: 1,
      focusDist: 0,
      shake: 0,
      wet: 1,
    },
    exposure: 1,
    env: envTarget ? envTarget.texture : null,
    interiorEnv: null,
    resolution: new THREE.Vector2(4, 4),
    depthTextureIsLive: false,
    tune: postPipeline ? postPipeline.TUNE : {},

    get advanced() {
      return advanced;
    },
    get autoExposure() {
      return postPipeline ? postPipeline.autoExposure : false;
    },
    set autoExposure(v: boolean) {
      if (postPipeline) postPipeline.autoExposure = Boolean(v);
    },
    get depthTexture() {
      if (!postPipeline) return null;
      needDepthCopy = true;
      try {
        return postPipeline.ensureDepthCopy();
      } catch {
        return null;
      }
    },

    addPrePass(fn) {
      prePasses.push(fn);
    },

    renderWorld(cam, target) {
      const prevRT = renderer.getRenderTarget();
      const prevShadow = renderer.shadowMap.needsUpdate;
      const prevTM = renderer.toneMapping;
      const prevExp = renderer.toneMappingExposure;
      const savedMask = cam.layers.mask;

      cam.layers.disable(LAYER_VIEW);
      renderer.shadowMap.needsUpdate = false;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.toneMappingExposure = 1;
      try {
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene, cam);
      } finally {
        cam.layers.mask = savedMask;
        renderer.setRenderTarget(prevRT);
        renderer.shadowMap.needsUpdate = prevShadow;
        renderer.toneMapping = prevTM;
        renderer.toneMappingExposure = prevExp;
      }
    },

    async onLevelReady() {
      renderer.shadowMap.needsUpdate = true;
      try {
        captureInteriorProbe();
      } catch (err: any) {
        console.error('[render] interior probe failed: ' + (err?.stack || err));
      }
      try {
        if (advanced) renderer.setRenderTarget(hdrTarget);
        await renderer.compileAsync(scene, camera);
        if (api.interiorEnv) {
          const prevEnv = scene.environment;
          scene.environment = api.interiorEnv;
          try {
            renderer.compile(scene, viewCamera);
          } finally {
            scene.environment = prevEnv;
          }
        }
      } catch {
        // Fallback compile if compileAsync unsupported
      }
      renderer.setRenderTarget(null);
      dynRes.settle = 3.5;
      dynRes.acc = 0;
      dynRes.n = 0;
    },

    setQuality(q: QualityPreset) {
      ctx.quality = q;
      const smSize = getShadowMapSize();
      if (sun.shadow.mapSize.x !== smSize) {
        sun.shadow.mapSize.set(smSize, smSize);
        if (sun.shadow.map) {
          sun.shadow.map.dispose();
          sun.shadow.map = null;
        }
      }
      const msaa = q.msaa | 0;
      if (hdrTarget.samples !== msaa) {
        hdrTarget.samples = msaa;
        hdrTarget.dispose();
      }
      postPipeline?.applyQuality();
      api.resize();
    },

    resize() {
      const w = Math.max(2, canvas.clientWidth || window.innerWidth);
      const h = Math.max(2, canvas.clientHeight || window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = ctx.quality.scale || 1;

      if (advanced) {
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        let effScale = scale * dynRes.scale;
        const budget: Record<string, number> = { low: 1e6, medium: 15e5, high: 23e5, ultra: 37e5 };
        const maxPixels = budget[ctx.quality.name] || 23e5;
        const totalPixels = w * dpr * h * dpr * effScale * effScale;
        if (totalPixels > maxPixels) effScale *= Math.sqrt(maxPixels / totalPixels);

        const rw = Math.max(16, Math.round(w * dpr * effScale));
        const rh = Math.max(16, Math.round(h * dpr * effScale));
        hdrTarget.setSize(rw, rh);
        const depthImg = hdrDepthTex.image as { width: number; height: number };
        if (depthImg.width !== rw || depthImg.height !== rh) {
          depthImg.width = rw;
          depthImg.height = rh;
          hdrDepthTex.needsUpdate = true;
        }
        postPipeline?.resize(rw, rh);
        api.resolution.set(rw, rh);
      } else {
        renderer.setPixelRatio(dpr * scale);
        renderer.setSize(w, h, false);
        api.resolution.set(Math.round(w * dpr * scale), Math.round(h * dpr * scale));
      }

      camera.aspect = viewCamera.aspect = w / h;
      camera.updateProjectionMatrix();
      viewCamera.updateProjectionMatrix();
    },

    frame(dt: number) {
      const now = performance.now();
      if (prevPerfMs) updateDynamicRes(now - prevPerfMs);
      prevPerfMs = now;
      frameCounter++;
      renderer.info.reset();
      lightPool.update(dt);

      const t = ctx.time ? ctx.time.t : frameCounter / 60;
      sky.material.uniforms.uTime.value = t;
      thunderState.t += dt;
      thunderState.value =
        thunderState.t < 0.9
          ? thunderState.power *
            Math.exp(-thunderState.t * 5) *
            (0.55 + 0.45 * Math.sin(thunderState.t * 47) * Math.sin(thunderState.t * 13 + 1)) *
            0.35
          : 0;
      sky.material.uniforms.uFlash.value = Math.max(0, thunderState.value);

      syncViewCamera();
      for (const fn of prePasses) {
        try {
          fn(renderer, scene, camera);
        } catch (err: any) {
          logErrorOnce('pre', '[render] pre-pass threw: ' + (err?.stack || err));
        }
      }

      if (advanced) {
        try {
          renderAdvanced(dt);
        } catch (err: any) {
          advanced = false;
          try {
            gl.depthRange(0, 1);
            renderer.setRenderTarget(null);
          } catch {
            // Ignore cleanup failure
          }
          console.error('[render] advanced pipeline disabled, falling back to forward rendering: ' + (err?.stack || err));
          api.resize();
        }
      }
      if (!advanced) renderForward();

      lastStats = {
        calls: renderer.info.render.calls,
        tris: renderer.info.render.triangles,
      };
    },

    stats() {
      const info = renderer.info;
      return {
        calls: lastStats.calls,
        tris: lastStats.tris,
        geos: info.memory.geometries,
        tex: info.memory.textures,
        programs: info.programs ? info.programs.length : 0,
        res: [api.resolution.x, api.resolution.y],
        scale: dynRes.scale,
        advanced,
        softShadows,
        adapt: postPipeline && params.shot ? postPipeline.readAdapt() : undefined,
      };
    },
  };

  let probe: {
    cubeRT: THREE.WebGLCubeRenderTarget;
    cam: THREE.CubeCamera;
    pmrem: THREE.PMREMGenerator;
    out: THREE.WebGLRenderTarget | null;
  } | null = null;

  function captureInteriorProbe(): void {
    const boxes = ctx.level?.interiorBoxes;
    if (!boxes || !boxes.length) return;
    const box = boxes[0];
    const cx = (box.min.x + box.max.x) / 2;
    const cz = (box.min.z + box.max.z) / 2;
    const cy = box.min.y + Math.min(2.4, (box.max.y - box.min.y) * 0.4);

    if (!probe) {
      const cubeRT = new THREE.WebGLCubeRenderTarget(128, {
        type: THREE.HalfFloatType,
        generateMipmaps: false,
      });
      probe = {
        cubeRT,
        cam: new THREE.CubeCamera(0.15, 300, cubeRT),
        pmrem: new THREE.PMREMGenerator(renderer),
        out: null,
      };
      probe.cam.layers.set(LAYER_WORLD);
    }

    probe.cam.position.set(cx, cy, cz);
    probe.cam.updateMatrixWorld(true);
    const savedTM = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    sky.material.uniforms.uEnv.value = 1;
    renderer.shadowMap.needsUpdate = true;
    try {
      probe.cam.update(renderer, scene);
    } finally {
      sky.material.uniforms.uEnv.value = 0;
      renderer.toneMapping = savedTM;
      renderer.setRenderTarget(null);
    }

    probe.out?.dispose();
    probe.out = probe.pmrem.fromCubemap(probe.cubeRT.texture);
    api.interiorEnv = probe.out.texture;

    let assigned = 0;
    const seen = new Set<THREE.Material>();
    scene.traverse((obj) => {
      const rawMat = (obj as THREE.Mesh).material;
      const mats = rawMat ? (Array.isArray(rawMat) ? rawMat : [rawMat]) : null;
      if (!mats) return;
      for (const m of mats) {
        if (!m || seen.has(m) || m.userData?.interior !== true || !('envMap' in m)) continue;
        seen.add(m);
        (m as THREE.MeshStandardMaterial).envMap = api.interiorEnv;
        if (!m.userData.keepEnvIntensity) {
          (m as THREE.MeshStandardMaterial).envMapIntensity = INTERIOR_ENV_INTENSITY;
        }
        m.needsUpdate = true;
        assigned++;
      }
    });
    if (assigned) console.log(`[render] interior probe assigned to ${assigned} material(s)`);
  }

  api.captureInteriorProbe = captureInteriorProbe;
  api.resize();
  window.addEventListener('resize', () => api.resize());

  // Driver self-test with automatic PCF / forward fallbacks
  try {
    const testMat = new THREE.MeshStandardMaterial({ color: 0x808080 });
    const testBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), testMat);
    testBox.castShadow = testBox.receiveShadow = true;
    testBox.position.set(0, 0.5, -3);
    scene.add(testBox);

    const runSelfTest = (): void => {
      syncViewCamera();
      if (advanced) renderAdvanced(0.016);
      else renderForward();
    };

    try {
      runSelfTest();
    } catch (err: any) {
      if (advanced) {
        advanced = false;
        console.error('[render] advanced pipeline failed its self test, using forward fallback: ' + (err?.message || err));
      }
    }

    if (shaderErrors.shadow && softShadows) {
      restoreShadowChunk();
      softShadows = false;
      shaderErrors.shadow = false;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      sun.shadow.radius = 2;
      testMat.dispose();
      testBox.material = new THREE.MeshStandardMaterial({ color: 0x808081 });
      console.warn('[render] soft shadow chunk rejected by the driver, using stock PCF');
      try {
        runSelfTest();
      } catch {
        advanced = false;
      }
    }

    if (shaderErrors.sky) console.error('[render] sky shader failed to compile');
    scene.remove(testBox);
    testBox.geometry.dispose();
    testMat.dispose();
    testBox.material.dispose();

    if (!advanced) {
      try {
        gl.depthRange(0, 1);
        renderer.setRenderTarget(null);
      } catch {
        // Ignore
      }
      api.resize();
    }
    frameCounter = 0;
  } catch (err: any) {
    console.error('[render] self test threw: ' + (err?.stack || err));
  }

  return api;
}

export function showcase(ctx: GameContext): ShowcaseResult {
  const group = new THREE.Group();
  group.name = 'render-showcase';
  const add = <T extends THREE.Object3D>(obj: T): T => {
    group.add(obj);
    return obj;
  };

  // PBR roughness / metalness calibration spheres
  const sphereGeo = new THREE.SphereGeometry(0.42, 48, 24);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 7; col++) {
      const mat = new THREE.MeshStandardMaterial({
        color: row ? 0xb9b4a8 : 0x7a2a1c,
        roughness: 0.06 + col * 0.15,
        metalness: row ? 1 : 0,
      });
      const sphere = new THREE.Mesh(sphereGeo, mat);
      sphere.position.set(-3.6 + col * 1.2, 0.42 + row * 1.05, row * -1.1);
      sphere.castShadow = sphere.receiveShadow = true;
      add(sphere);
    }
  }

  const blocks: Array<[string, number, number, number, number, number]> = [
    ['paint_orange', -5.2, 1.4, 1.3, 1.2, 2.2],
    ['steel_worn', 4.6, 1, 0.9, 1, 1.6],
    ['paint_teal', 5.6, 0.6, 2.4, 0.9, 3.6],
    ['concrete', -2.2, 0.5, 0.5, 2.6, 3.2],
  ];
  for (const [matName, x, w, h, d, z] of blocks) {
    const mesh = makeMesh(bevelBox(w, h, d, 0.03, 'bottom'), ctx.mats.get(matName));
    mesh.position.set(x, 0, z);
    mesh.rotation.y = x * 0.2;
    add(mesh);
  }

  for (let i = 0; i < 5; i++) {
    const pallet = makeMesh(bevelBox(0.5, 0.5, 0.5, 0.02, 'bottom'), ctx.mats.get('wood_pallet'));
    pallet.position.set(0.5 + i * 0.52, 0, 3.4 + (i % 2) * 0.04);
    add(pallet);
  }
  {
    const topPallet = makeMesh(bevelBox(0.5, 0.5, 0.5, 0.02, 'bottom'), ctx.mats.get('wood_pallet'));
    topPallet.position.set(1.3, 0.5, 3.42);
    topPallet.rotation.y = 0.3;
    add(topPallet);
  }

  // Slotted shadow-shaft wall
  const concreteMat = ctx.mats.get('concrete_dirty');
  const wallX = 9;
  const wallH = 7.5;
  const pillars: Array<[number, number]> = [
    [-14, -5.2],
    [-4.7, -1.6],
    [-1.1, 1.9],
    [2.4, 5.6],
    [6.3, 14],
  ];
  for (const [z0, z1] of pillars) {
    const p = makeMesh(worldUvBox(0.4, wallH, z1 - z0, 'bottom'), concreteMat);
    p.position.set(wallX, 0, (z0 + z1) / 2);
    add(p);
  }
  {
    const lintel = makeMesh(worldUvBox(0.4, 1.2, 28, 'bottom'), concreteMat);
    lintel.position.set(wallX, wallH, 0);
    add(lintel);
  }

  // Enclosed shed for interior dust / AO demonstration
  const shedPanels: Array<[number, number, number, number, number, number]> = [
    [-12, 0, -9, 6, 4, 0.3],
    [-12, 0, -3, 6, 4, 0.3],
    [-15, 0, -6, 0.3, 4, 6.3],
    [-12, 4, -6, 6.6, 0.3, 6.6],
  ];
  for (const [x, y, z, w, h, d] of shedPanels) {
    const wall = makeMesh(worldUvBox(w, h, d, 'bottom'), ctx.mats.get('steel_dark'));
    wall.position.set(x, y, z);
    add(wall);
  }
  {
    const strip = new THREE.Mesh(worldUvBox(2.4, 0.06, 0.06), ctx.mats.emissive(0xffb060, 14));
    strip.position.set(-12, 3.6, -6);
    add(strip);
  }
  {
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), ctx.mats.emissive(0xff3a20, 30));
    beacon.position.set(4.6, 1.02, 1.6);
    add(beacon);
  }

  ctx.scene.add(group);
  return {
    cam: [-8.5, 1.7, 4.2],
    target: [3, 1.5, 0.4],
    update: () => {
      const post = ctx.render.post;
      const mode = Math.round(ctx.camera.position.y * 1000) % 10;
      post.damage = mode === 1 ? 0.8 : 0;
      post.lowHealth = mode === 2 ? 0.85 : 0;
      post.ads = mode === 3 ? 1 : 0;
      post.flash = mode === 4 ? 0.35 : 0;
      post.fade = mode === 5 ? 0.5 : 0;
    },
  };
}

export { createRenderer as Hg, showcase as sA };
