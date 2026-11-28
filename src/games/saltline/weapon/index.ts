/**
 * Weapon viewmodel runtime, spring-damped kinematics, ADS/sprint/reload state machine, firing & showcase.
 * 第一人称武器控制器与展台：弹簧阻尼姿态、开火扩散、抛壳与换弹状态机。
 */

import * as THREE from 'three';
import { vf, zc } from '../../../engine/core/config.js';
import { Fo, Zn, bi, kn } from '../../../engine/core/rng.js';
import type { GameContext, ShowcaseResult, WeaponModule } from '../../../engine/core/types.js';
import { Bf, Kc, type SpringState, Vv, Wv, Yo, i0, ma, pa } from '../../../engine/procedural/cad-core.js';
import { F_, N_, PAC9_POSES, PAC9_STATS, U_, mi, w_ } from './pac9-rifle.js';

const gi = THREE.Vector3;
const fm = THREE.Quaternion;

const Gv = PAC9_STATS.magSize;
const B_ = PAC9_STATS.reserve;
const O_ = PAC9_STATS.rpm;
const H_ = PAC9_STATS.damage;
const V_ = PAC9_STATS.range;
const eu = PAC9_POSES.hip;
const qv = PAC9_POSES.ads;
const tu = PAC9_POSES.sprint;
const nu = PAC9_POSES.reload;
const W_ = PAC9_STATS.reloadTac;
const G_ = PAC9_STATS.reloadEmpty;

interface ArmKeyframe {
  p: THREE.Vector3;
  q: THREE.Quaternion;
}

interface ReloadProgress {
  t: number;
  T: number;
  empty: boolean;
  f: Record<string, number>;
}

interface WeaponKinematics {
  t: number;
  cooldown: number;
  prevFire: boolean;
  dryDone: boolean;
  autoReload: number;
  reload: ReloadProgress | null;
  burst: number;
  lastShot: number;
  bloom: number;
  heat: number;
  smoke: number;
  smokeTick: number;
  adsLin: number;
  adsE: number;
  sprintT: number;
  reloadW: number;
  rackW: number;
  bobPhase: number;
  bobAmt: number;
  finger: number;
  boltT: number;
  boltLocked: boolean;
  flashT: number;
  flashDur: number;
  recPhase: number;
  wasGround: boolean;
  lastVy: number;
  spreadS: number;
  idleT: number;
  inspect: number;
  kZ: SpringState;
  kP: SpringState;
  kY: SpringState;
  kR: SpringState;
  swY: SpringState;
  swP: SpringState;
  jY: SpringState;
  jP: SpringState;
  bump: SpringState;
}

type SpringKey = 'kZ' | 'kP' | 'kY' | 'kR' | 'swY' | 'swP' | 'jY' | 'jP' | 'bump';
const SPRING_KEYS: readonly SpringKey[] = ['kZ', 'kP', 'kY', 'kR', 'swY', 'swP', 'jY', 'jP', 'bump'];

export async function dm(ctx: GameContext): Promise<WeaponModule> {
  const root = new THREE.Group();
  root.name = 'viewmodel-pac9';
  const geos = w_();
  const matScales: Record<string, number> = {
    anodized_black: 2,
    gunmetal: 2,
    brass: 4,
    glove_fabric: 3,
    rubber: 4,
  };
  const getMat = (name: string): THREE.MeshStandardMaterial =>
    ctx.mats.get(name, {
      triplanar: true,
      vertexColors: true,
      scale: matScales[name] || 1,
    });
  const makePart = (geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  };

  const matAno = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.0085, 0.009, 0.0105),
    roughness: 0.4,
    metalness: 0.45,
    vertexColors: true,
  });
  matAno.name = 'pac9_anodised';
  Bf(matAno, 0);

  const matMatte = new THREE.MeshStandardMaterial({
    color: 16777215,
    roughness: 0.92,
    metalness: 0,
    vertexColors: true,
  });
  matMatte.name = 'pac9_matte';

  const matPhos = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.016, 0.016, 0.0165),
    roughness: 0.5,
    metalness: 0.7,
    vertexColors: true,
  });
  matPhos.name = 'pac9_phosphate';
  Bf(matPhos, 1);

  const matPoly = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.0125, 0.0128, 0.0135),
    roughness: 0.62,
    metalness: 0,
    vertexColors: true,
  });
  matPoly.name = 'pac9_polymer';
  Bf(matPoly, 2);

  const matPolyTan = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.105, 0.08, 0.05),
    roughness: 0.62,
    metalness: 0,
    vertexColors: true,
  });
  matPolyTan.name = 'pac9_polymer_tan';
  Bf(matPolyTan, 2);

  root.add(makePart(geos.ano, matAno), makePart(geos.gun, matPhos), makePart(geos.poly, matPoly), makePart(geos.plain, matMatte));
  const boltMesh = makePart(geos.bolt, matPhos);
  root.add(boltMesh);

  const magGroup = new THREE.Group();
  const magBasePos = new gi().fromArray(mi.magPos);
  magGroup.position.copy(magBasePos);
  const roundMesh = makePart(geos.round, getMat('brass'));
  magGroup.add(makePart(geos.mag, matPolyTan), roundMesh);
  root.add(magGroup);

  let markingsMesh: THREE.Mesh | null = null;
  try {
    markingsMesh = F_([
      ['model', -0.0168, -0.0315, 0.064, 0.0095, 'L'],
      ['maker', -0.0168, -0.042, 0.064, 0.003, 'L'],
      ['cal', -0.0168, -0.0465, 0.064, 0.0028, 'L'],
      ['prop', -0.0168, -0.071, 0.066, 0.0026, 'L'],
      ['auto', -0.0168, -0.027, -0.0335, 0.0036, 'L'],
      ['semi', -0.0168, -0.0262, -0.049, 0.0036, 'L'],
      ['safe', -0.0168, -0.0362, -0.062, 0.0036, 'L'],
      ['rack', -0.0168, -0.004, -0.205, 0.02, 'L'],
      ['warn', -0.0181, -0.01, 0.03, 0.0062, 'L'],
      ['optic', -0.0195, 0.0735, 0.021, 0.0024, 'L'],
      ['model', 0.0168, -0.0315, 0.068, 0.0095, 'R'],
      ['warn', 0.0168, -0.066, 0.066, 0.0075, 'R'],
      ['rack', 0.0168, -0.004, -0.205, 0.02, 'R'],
      ['auto', 0.0168, -0.027, -0.0335, 0.0036, 'R'],
      ['safe', 0.0168, -0.0362, -0.062, 0.0036, 'R'],
      ['optic', 0.0195, 0.0735, 0.021, 0.0024, 'R'],
      ['cal', 0.0181, 0.0245, -0.055, 0.0026, 'R'],
      ['r2', 0, 0.04365, -0.0816, 0.003, 'T'],
      ['r4', 0, 0.04365, -0.0616, 0.003, 'T'],
      ['r6', 0, 0.04365, 0.0584, 0.003, 'T'],
      ['r8', 0, 0.04365, 0.0784, 0.003, 'T'],
      ['r10', 0, 0.04365, 0.0984, 0.003, 'T'],
      ['r12', 0, 0.04365, 0.1184, 0.003, 'T'],
    ]);
    markingsMesh.castShadow = false;
    markingsMesh.receiveShadow = true;
    markingsMesh.frustumCulled = false;
    root.add(markingsMesh);
  } catch (err) {
    console.warn('[weapon] markings skipped: ' + err);
  }

  const opticMesh = U_(
    mi.window.map((p) => [p[0] * 1.01, (p[1] - mi.sightY) * 1.01 + mi.sightY]),
    mi.lensF + 0.0025
  );
  opticMesh.frustumCulled = false;
  root.add(opticMesh);

  const flashMesh = N_();
  flashMesh.position.fromArray(mi.muzzle);
  flashMesh.visible = false;
  root.add(flashMesh);

  const toHandDir = (q: THREE.Quaternion, v: [number, number, number], mirror = false): [number, number, number] => {
    const d = new gi(v[0], v[1], v[2]).normalize().applyQuaternion(q.clone().invert());
    if (mirror) d.x *= -1;
    return [d.x, d.y, d.z];
  };

  const rWristQuat = i0(-0.24, 0, 0).multiply(i0(0, 0, -Math.PI / 2));
  const rArm = Vv({
    mirror: false,
    fingers: [null, [0.62, 1.72, 0.8, 0], [0.68, 1.7, 0.8, -0.03], [0.74, 1.66, 0.8, -0.09]],
    indexPoses: [
      [0.1, 0.16, 0.1, 0.05],
      [0.46, 1.15, 0.5, 0],
    ],
    thumb: [
      toHandDir(rWristQuat, [-0.85, 0.05, -0.5]),
      toHandDir(rWristQuat, [-0.6, -0.05, -0.8]),
      toHandDir(rWristQuat, [-0.05, -0.2, -0.97]),
    ],
    forearm: toHandDir(rWristQuat, [0.27, -0.44, 0.86]),
    sleeve: 0.34,
  });

  const rArmGroup = new THREE.Group();
  rArmGroup.quaternion.copy(rWristQuat);
  rArmGroup.position.fromArray(mi.grip).sub(new gi(0.006, -0.031, -0.085).applyQuaternion(rWristQuat));
  const gloveMat = getMat('glove_fabric');
  rArmGroup.add(makePart(rArm.fabric, gloveMat));
  const indexMesh = makePart(rArm.index![0].clone(), gloveMat);
  rArmGroup.add(indexMesh);
  root.add(rArmGroup);

  const indexRest = rArm.index![0].attributes;
  const indexPull = rArm.index![1].attributes;
  let lastTrigger = -1;

  function setTriggerPull(t: number): void {
    if (Math.abs(t - lastTrigger) < 0.004) return;
    lastTrigger = t;
    const pos = indexMesh.geometry.attributes.position as THREE.BufferAttribute;
    const nrm = indexMesh.geometry.attributes.normal as THREE.BufferAttribute;
    const p0 = indexRest.position.array as Float32Array;
    const p1 = indexPull.position.array as Float32Array;
    const n0 = indexRest.normal.array as Float32Array;
    const n1 = indexPull.normal.array as Float32Array;
    for (let idx = 0; idx < p0.length; idx++) {
      (pos.array as Float32Array)[idx] = p0[idx] + (p1[idx] - p0[idx]) * t;
      (nrm.array as Float32Array)[idx] = n0[idx] + (n1[idx] - n0[idx]) * t;
    }
    pos.needsUpdate = true;
    nrm.needsUpdate = true;
  }

  const lWristQuat = i0(0, 0, Math.PI / 2).multiply(i0(0.06, 0, 0));
  const lArm = Vv({
    mirror: true,
    fingers: [
      [1.27, 1.42, 0.75, 0.02],
      [1.3, 1.45, 0.75, 0],
      [1.3, 1.45, 0.75, -0.02],
      [1.33, 1.45, 0.75, -0.05],
    ],
    thumb: [
      toHandDir(lWristQuat, [0, 0.25, -0.97], true),
      toHandDir(lWristQuat, [0.05, 0.1, -0.99], true),
      toHandDir(lWristQuat, [0, 0, -1], true),
    ],
    forearm: toHandDir(lWristQuat, [-0.5, -0.35, 0.79], true),
    sleeve: 0.34,
  });

  const lArmGroup = new THREE.Group();
  lArmGroup.add(makePart(lArm.fabric, gloveMat));
  root.add(lArmGroup);

  const lPalmPivot = new gi(0, -0.015, -0.055);
  const armKey = (q: THREE.Quaternion, p: [number, number, number], pivot = lPalmPivot): ArmKeyframe => ({
    q: q.clone(),
    p: new gi(p[0], p[1], p[2]).sub(pivot.clone().applyQuaternion(q)),
  });
  const offsetKey = (base: ArmKeyframe, dx: number, dy: number, dz: number, qOverride: THREE.Quaternion | null = null): ArmKeyframe => ({
    q: qOverride ? qOverride.clone() : base.q.clone(),
    p: base.p.clone().add(new gi(dx, dy, dz)),
  });

  const magPalmQ = i0(0, 0, Math.PI / 2).multiply(i0(0.12, 0, 0));
  const lKeyRest = armKey(lWristQuat, [-0.015, -0.062, -0.236]);
  const lKeyMag = armKey(magPalmQ, [-0.0135, -0.15, -0.0745]);
  const lKeyReach = offsetKey(lKeyMag, -0.035, -0.02, 0.01);
  const lKeyDrop = offsetKey(lKeyMag, -0.06, -0.3, 0.13, magPalmQ.clone().multiply(i0(-0.5, 0, 0.25)));
  const lKeyPreSeat = offsetKey(lKeyMag, 0, -0.035, 0.004);
  const lKeySlapDown = offsetKey(lKeyMag, -0.004, -0.06, 0);
  const lKeySlapUp = offsetKey(lKeyMag, 0, -0.012, 0);
  const boltHandQ = i0(-0.6, 0, 0).multiply(
    new fm().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new gi(0, 0, 1), new gi(-1, 0, 0), new gi(0, -1, 0)))
  );
  const lKeyHandle = armKey(boltHandQ, [mi.handlePos[0] - 0.004, mi.handlePos[1], mi.handlePos[2]], new gi(0, -0.024, -0.118));
  const lKeyRack = offsetKey(lKeyHandle, 0, 0, mi.boltTravel);

  const tacTrack: Array<[number, ArmKeyframe]> = [
    [0, lKeyRest],
    [0.1, lKeyRest],
    [0.36, lKeyReach],
    [0.44, lKeyMag],
    [0.5, lKeyMag],
    [0.8, lKeyDrop],
    [0.98, lKeyDrop],
    [1.28, lKeyPreSeat],
    [1.35, lKeyMag],
    [1.45, lKeySlapDown],
    [1.52, lKeySlapUp],
    [1.62, lKeyMag],
    [1.7, lKeyReach],
    [2.02, lKeyRest],
    [9, lKeyRest],
  ];
  const emptyTrack: Array<[number, ArmKeyframe]> = [
    ...tacTrack.slice(0, 12),
    [1.7, lKeyReach],
    [1.96, lKeyHandle],
    [2.02, lKeyHandle],
    [2.14, lKeyRack],
    [2.19, lKeyRack],
    [2.26, lKeyHandle],
    [2.36, lKeyHandle],
    [2.66, lKeyRest],
    [9, lKeyRest],
  ];

  const tMagOut = 0.47;
  const tMagIn = 1.345;
  const tBoltStart = 2.02;
  const tBoltBack = 2.14;
  const tBoltFwd = 2.19;

  const interpPos = new gi();
  const interpQuat = new fm();
  const magRelQuat = new fm();

  function sampleTrack(track: Array<[number, ArmKeyframe]>, t: number): void {
    let idx = 0;
    while (idx < track.length - 2 && t > track[idx + 1][0]) idx++;
    const a = track[idx];
    const b = track[idx + 1];
    const w = Yo((t - a[0]) / Math.max(1e-4, b[0] - a[0]));
    interpPos.copy(a[1].p).lerp(b[1].p, w);
    interpQuat.copy(a[1].q).slerp(b[1].q, w);
  }

  lArmGroup.position.copy(lKeyRest.p);
  lArmGroup.quaternion.copy(lKeyRest.q);
  const invMagPalmQ = magPalmQ.clone().invert();
  root.traverse((obj) => {
    obj.layers.set(zc);
  });
  ctx.camera.add(root);

  const totalTris =
    Object.values(geos).reduce((acc, g) => acc + Kc(g), 0) +
    Kc(rArm.fabric) +
    Kc(rArm.index![0]) +
    Kc(lArm.fabric) +
    (markingsMesh ? Kc(markingsMesh.geometry) : 0) +
    2;
  let meshCount = 0;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) meshCount++;
  });
  console.log(`[weapon] ${mi.name}: ${Math.round(totalTris)} tris, ${meshCount} meshes (flash only while firing)`);

  const rand = ctx.rng && ctx.rng.fork ? ctx.rng.fork() : Math.random;
  const st: WeaponKinematics = {
    t: 0,
    cooldown: 0,
    prevFire: false,
    dryDone: false,
    autoReload: -1,
    reload: null,
    burst: 0,
    lastShot: -9,
    bloom: 0,
    heat: 0,
    smoke: 0,
    smokeTick: 0,
    adsLin: 0,
    adsE: 0,
    sprintT: 0,
    reloadW: 0,
    rackW: 0,
    bobPhase: 0,
    bobAmt: 0,
    finger: 0,
    boltT: 9,
    boltLocked: false,
    flashT: 0,
    flashDur: 0.05,
    recPhase: 0,
    wasGround: true,
    lastVy: 0,
    spreadS: 0.0125,
    idleT: 0,
    inspect: -1,
    kZ: pa(520, 30),
    kP: pa(380, 26),
    kY: pa(300, 22),
    kR: pa(300, 20),
    swY: pa(110, 15),
    swP: pa(110, 15),
    jY: pa(140, 13),
    jP: pa(140, 13),
    bump: pa(600, 30),
  };

  const debug = {
    freeze: false,
    reloadT: null as number | null,
    empty: false,
    flash: false,
    noFire: false,
  };

  const api: WeaponModule = {
    name: mi.name,
    ammo: Gv,
    magSize: Gv,
    reserve: B_,
    state: 'idle',
    ads: 0,
    spread: 0.0125,
    damage: H_,
    rpm: O_,
    root,
    debug,
    info: { tris: Math.round(totalTris), meshes: meshCount },
    update,
    reset,
    setVisible(visible: boolean) {
      root.visible = !!visible;
    },
    muzzleWorld,
    reloadNow: startReload,
    addAmmo(amount: number) {
      api.reserve += amount;
    },
    setWetness(wet: number) {
      Wv.value = Math.max(0, Math.min(1, +wet || 0));
    },
    snap() {
      st.adsLin = ctx.input.ads ? 1 : 0;
      for (const k of SPRING_KEYS) {
        st[k].x = 0;
        st[k].v = 0;
      }
      st.sprintT = ctx.player.sprinting ? 1 : 0;
    },
  };

  function reset(): void {
    api.ammo = Gv;
    api.reserve = B_;
    api.state = 'idle';
    api.ads = 0;
    Object.assign(st, {
      cooldown: 0,
      prevFire: false,
      dryDone: false,
      autoReload: -1,
      reload: null,
      burst: 0,
      lastShot: -9,
      bloom: 0,
      heat: 0,
      smoke: 0,
      adsLin: 0,
      adsE: 0,
      sprintT: 0,
      reloadW: 0,
      boltT: 9,
      boltLocked: false,
      flashT: 0,
      idleT: 0,
      inspect: -1,
    });
    for (const k of SPRING_KEYS) {
      st[k].x = 0;
      st[k].v = 0;
    }
    roundMesh.visible = true;
    magGroup.visible = true;
    magGroup.position.copy(magBasePos);
    magGroup.quaternion.identity();
    lArmGroup.position.copy(lKeyRest.p);
    lArmGroup.quaternion.copy(lKeyRest.q);
  }

  function localPointToWorld(localArr: [number, number, number], out: THREE.Vector3): THREE.Vector3 {
    root.updateMatrix();
    out.fromArray(localArr).applyMatrix4(root.matrix);
    const cam = ctx.camera;
    const scale = Math.tan((cam.fov * Math.PI) / 360) / Math.tan((ctx.viewCamera.fov * Math.PI) / 360);
    out.x *= scale;
    out.y *= scale;
    return out.applyQuaternion(cam.quaternion).add(cam.position);
  }

  function muzzleWorld(out = new gi()): THREE.Vector3 {
    return localPointToWorld(mi.muzzle, out);
  }

  function startReload(): boolean {
    if (st.reload || api.ammo >= api.magSize || api.reserve <= 0) return false;
    const empty = api.ammo <= 0;
    st.reload = { t: 0, T: empty ? G_ : W_, empty, f: {} };
    st.autoReload = -1;
    ctx.events.emit('weapon:reload', { phase: 'start', empty });
    return true;
  }

  const shotDir = new gi();
  const muzzlePos = new gi();
  const hitPos = new gi();
  const ejectPos = new gi();
  const ejectVel = new gi();
  const eyePos = new gi();

  function fireRound(): void {
    const player = ctx.player;
    const cam = ctx.camera;
    api.ammo--;
    st.burst++;
    st.lastShot = st.t;
    st.heat = Math.min(1.3, st.heat + 0.05);

    const spread = api.spread;
    const phi = rand() * Math.PI * 2;
    const rad = Math.tan(spread) * Math.sqrt(rand());
    shotDir.set(Math.cos(phi) * rad, Math.sin(phi) * rad, -1).normalize().applyQuaternion(cam.quaternion);
    eyePos.copy(player.eye || cam.position);

    let hit = null;
    try {
      hit = ctx.combat.playerShot(eyePos, shotDir, { damage: H_, range: V_ });
    } catch {
      /* combat optional during isolated showcase */
    }
    if (hit && hit.point) hitPos.copy(hit.point);
    else hitPos.copy(eyePos).addScaledVector(shotDir, V_);

    muzzleWorld(muzzlePos);
    const fx = ctx.fx;
    if (fx) {
      if (fx.tracer) fx.tracer(muzzlePos, hitPos);
      if (fx.shell) {
        localPointToWorld(mi.eject, ejectPos);
        ejectVel.set(2 + rand() * 1.2, 1.2 + rand() * 0.8, 0.5 - rand() * 0.6).applyQuaternion(cam.quaternion);
        if (player.vel) ejectVel.add(player.vel);
        fx.shell(ejectPos, ejectVel);
      }
    }
    if (ctx.render && ctx.render.lightPool) {
      ctx.render.lightPool.flash(muzzlePos, 16756832, 45, 9, 0.05);
    }
    ctx.events.emit('weapon:fire', { origin: eyePos, dir: shotDir, muzzle: muzzlePos, ads: st.adsE });

    const stanceMul = bi(1, 0.55, st.adsE) * (player.crouching ? 0.85 : 1);
    const burstMul = st.burst <= 9 ? 1 : 0.38;
    const hKick =
      (st.burst < 4
        ? (rand() - 0.5) * 0.0022
        : Math.sin(st.burst * 0.57 + st.recPhase) * 0.0042 + (rand() - 0.5) * 0.002) * stanceMul;

    if (player.addRecoil) player.addRecoil(0.0068 * burstMul * stanceMul * (0.85 + rand() * 0.3), hKick);
    if (player.addShake) player.addShake(0.12 * stanceMul);

    st.kZ.v += 1.5 * bi(1, 0.6, st.adsE);
    st.kP.v += 1.5 * stanceMul;
    st.kY.v += (rand() - 0.5) * 1 * stanceMul;
    st.kR.v += (rand() - 0.5) * 1.8 * stanceMul;
    st.bloom = Math.min(1, st.bloom + 0.17);
    st.flashT = st.flashDur = 0.036 + rand() * 0.02;

    const u = (flashMesh.material as THREE.ShaderMaterial).uniforms;
    u.uSeed.value = rand() * 100;
    u.uJet.value = 0.6 + rand() * 0.6;
    flashMesh.rotation.z = (rand() - 0.5) * 0.4;
    const scale = (0.8 + rand() * 0.5) * bi(1, 0.62, st.adsE);
    flashMesh.scale.set(scale, scale, scale * (0.8 + rand() * 0.5));
    st.boltT = 0;
    if (api.ammo <= 0) {
      st.boltLocked = true;
      roundMesh.visible = false;
    }
  }

  function update(dt: number): void {
    const player = ctx.player;
    const input = ctx.input;
    if (!player || !input || !player.alive) {
      st.prevFire = false;
      if (flashMesh) flashMesh.visible = false;
      return;
    }
    st.t += dt;
    const firing = !!input.fire && root.visible && !debug.noFire;
    st.prevFire = firing;
    if (!firing) st.dryDone = false;

    const wantSprint = !!player.sprinting && !firing && !input.ads && !st.reload;
    st.sprintT = kn(st.sprintT, wantSprint ? 1 : 0, 9, dt);
    if (input.pressed && input.pressed('reload')) startReload();
    if (st.autoReload >= 0) {
      st.autoReload -= dt;
      if (st.autoReload < 0) startReload();
    }

    let boltFrac = 0;
    if (debug.reloadT != null && !st.reload) {
      st.reload = { t: 0, T: debug.empty ? G_ : W_, empty: debug.empty, f: {} };
    }
    if (st.reload) {
      const rl = st.reload;
      if (debug.reloadT != null) rl.t = debug.reloadT;
      else rl.t += dt;
      const rt = rl.t;
      const hitCue = (phase: string, cueTime: number): boolean => {
        if (rt >= cueTime && !rl.f[phase]) {
          rl.f[phase] = 1;
          ctx.events.emit('weapon:reload', { phase, empty: rl.empty });
          return true;
        }
        return false;
      };
      if (hitCue('magout', tMagOut)) st.bump.v -= 0.25;
      if (rt > 0.86 && !rl.f.fresh) {
        rl.f.fresh = 1;
        roundMesh.visible = true;
      }
      if (hitCue('magin', tMagIn)) {
        st.bump.v += 0.55;
        const load = Math.min(api.magSize - api.ammo, api.reserve);
        api.ammo += load;
        api.reserve -= load;
        if (!rl.empty) st.boltLocked = false;
      }
      if (rt >= 1.5 && !rl.f.tap) {
        rl.f.tap = 1;
        st.bump.v += 0.4;
      }
      if (rl.empty) {
        if (rt >= tBoltStart) {
          boltFrac = rt < tBoltBack ? Yo((rt - tBoltStart) / (tBoltBack - tBoltStart)) : rt < tBoltFwd ? 1 : Math.max(0, 1 - (rt - tBoltFwd) / 0.035);
        }
        if (hitCue('bolt', tBoltFwd)) {
          st.boltLocked = false;
          st.bump.v += 0.3;
          st.kZ.v -= 0.5;
        }
      }
      sampleTrack(rl.empty ? emptyTrack : tacTrack, rt);
      lArmGroup.position.copy(interpPos);
      lArmGroup.quaternion.copy(interpQuat);
      if (rt >= tMagOut && rt < tMagIn) {
        magRelQuat.copy(interpQuat).multiply(invMagPalmQ);
        magGroup.quaternion.copy(magRelQuat);
        magGroup.position.copy(magBasePos).sub(lKeyMag.p).applyQuaternion(magRelQuat).add(interpPos);
      } else {
        magGroup.quaternion.identity();
        magGroup.position.copy(magBasePos);
      }
      const inW = Yo(rt / 0.3);
      const outW = 1 - Yo((rt - (rl.T - 0.46)) / 0.4);
      st.reloadW = Math.min(inW, outW);
      st.rackW = rl.empty ? Yo((rt - 1.62) / 0.3) * outW : 0;
      if (rt >= rl.T && debug.reloadT == null) {
        st.reload = null;
        st.reloadW = 0;
        st.rackW = 0;
        ctx.events.emit('weapon:reload', { phase: 'done' });
        lArmGroup.position.copy(lKeyRest.p);
        lArmGroup.quaternion.copy(lKeyRest.q);
      }
    }

    st.cooldown -= dt;
    const canFire = !st.reload && st.sprintT < 0.45;
    if (firing && canFire) {
      if (api.ammo > 0) {
        let shots = 0;
        while (st.cooldown <= 0 && api.ammo > 0 && shots < 3) {
          fireRound();
          st.cooldown += 60 / O_;
          shots++;
        }
      } else if (!st.dryDone) {
        st.dryDone = true;
        ctx.events.emit('weapon:dry', {});
        st.bump.v -= 0.08;
        if (api.reserve > 0) st.autoReload = 0.32;
      }
    }
    if (st.cooldown < 0) st.cooldown = Math.max(st.cooldown, -0.001);
    if (st.t - st.lastShot > 0.24) {
      if (st.burst > 0) st.recPhase = rand() * 6.28;
      st.burst = 0;
    }
    st.bloom = Math.max(0, st.bloom - dt * 1.5);
    if (st.t - st.lastShot > 0.11 && st.t - st.lastShot < 0.11 + dt * 1.5 && st.heat > 0.4) {
      st.smoke = Math.min(1.6, st.heat * 1.3);
    }
    if (st.smoke > 0) {
      st.smoke -= dt;
      st.smokeTick -= dt;
      if (st.smokeTick <= 0 && ctx.fx && ctx.fx.smoke) {
        st.smokeTick = 0.085;
        muzzleWorld(muzzlePos);
        ctx.fx.smoke(muzzlePos, { size: 0.1 + st.smoke * 0.06, life: 1.3, rise: 0.5, count: 1, alpha: 0.22 });
      }
    }
    st.heat = Math.max(0, st.heat - dt * 0.2);

    const wantAds = !!input.ads && !st.reload && st.sprintT < 0.35;
    st.adsLin = Zn(st.adsLin + (wantAds ? dt : -dt) / 0.18, 0, 1);
    st.adsE = Yo(st.adsLin);
    api.ads = st.adsE;

    const spd = player.speed || 0;
    const spdNorm = Fo(spd / 6);
    const targetSpread =
      bi(0.0125, 0.0012, st.adsE) +
      spdNorm * bi(0.013, 0.004, st.adsE) +
      st.bloom * bi(0.0065, 0.0022, st.adsE) +
      (player.onGround === false ? 0.022 : 0) -
      (player.crouching ? 0.002 * (1 - st.adsE) : 0);
    st.spreadS = kn(st.spreadS, targetSpread, 18, dt);
    api.spread = st.spreadS;

    if (
      firing ||
      !!input.ads ||
      !!st.reload ||
      spd > 0.2 ||
      (input.look && Math.abs(input.look.dx) + Math.abs(input.look.dy) > 0.002) ||
      st.sprintT > 0.1
    ) {
      st.idleT = 0;
      if (st.inspect >= 0) st.inspect = Math.max(st.inspect, 2.9);
    } else {
      st.idleT += dt;
    }
    if (st.inspect < 0 && st.idleT > 24) st.inspect = 0;

    let insA = 0;
    let insB = 0;
    let insC = 0;
    if (st.inspect >= 0) {
      const it = (st.inspect += dt);
      insA = Yo(it / 0.5) * (1 - Yo((it - 1.4) / 0.5));
      insB = Yo((it - 1.5) / 0.5) * (1 - Yo((it - 2.8) / 0.5));
      insC = Yo(it / 0.5) * (1 - Yo((it - 2.9) / 0.5));
      if (it > 3.5) {
        st.inspect = -1;
        st.idleT = 0;
      }
    }

    api.state = st.reload
      ? 'reloading'
      : st.inspect >= 0
        ? 'inspect'
        : st.sprintT > 0.5
          ? 'sprinting'
          : st.t - st.lastShot < 0.14
            ? 'firing'
            : 'idle';

    st.boltT += dt;
    const cycleDur = 0.072;
    let boltAuto = st.boltT < cycleDur ? Math.sin((Math.PI * st.boltT) / cycleDur) : 0;
    if (st.boltLocked && st.boltT > cycleDur * 0.5) boltAuto = Math.max(boltAuto, 0.86);
    boltMesh.position.z = mi.boltTravel * Math.max(boltAuto * 0.95, boltFrac);

    st.finger = kn(st.finger, (firing && canFire) || debug.flash ? 1 : 0, 30, dt);
    setTriggerPull(st.finger);

    const fUniforms = (flashMesh.material as THREE.ShaderMaterial).uniforms;
    if (debug.flash) {
      st.flashT = st.flashDur = 0.05;
      fUniforms.uSeed.value = 3.7;
    }
    st.flashT -= dt;
    fUniforms.uInt.value = st.flashT > 0 ? 9.5 * Math.sqrt(Math.max(0, st.flashT / st.flashDur)) : 0;
    fUniforms.uHeat.value = Fo((st.heat - 0.45) / 0.8) * 2.2;
    flashMesh.visible = fUniforms.uInt.value > 0 || fUniforms.uHeat.value > 0.02;
    if (debug.freeze) return;

    const onGround = player.onGround !== false;
    const vy = player.vel ? player.vel.y : 0;
    st.bobAmt = kn(st.bobAmt, onGround ? Fo(spd / 3.6) : 0, 8, dt);
    st.bobPhase += dt * (spd > 0.3 && onGround ? 5.2 + spd * 1.55 : 0);

    const bp = st.bobPhase;
    const bobScale = st.bobAmt * bi(1, 0.12, st.adsE) * (1 + st.sprintT * 1.4);
    const bobX = Math.sin(bp) * 0.006 * bobScale;
    const bobY = (Math.sin(2 * bp) * 0.0042 - Math.pow(0.5 + 0.5 * Math.cos(2 * bp + 0.6), 4) * 0.0048) * bobScale;
    const swayMask = bi(1, 0.3, st.adsE);
    const swayTime = st.t;
    const swayLook = bi(1, 0.4, st.adsE);

    st.swY.v += Zn(input.look ? input.look.dx : 0, -0.2, 0.2) * 3.2 * swayLook;
    st.swP.v += Zn(input.look ? input.look.dy : 0, -0.2, 0.2) * 2.6 * swayLook;
    ma(st.swY, 0, dt);
    ma(st.swP, 0, dt);
    st.swY.x = Zn(st.swY.x, -0.09, 0.09);
    st.swP.x = Zn(st.swP.x, -0.07, 0.07);

    if (st.wasGround && !onGround && vy > 1) {
      st.jY.v -= 0.22;
      st.jP.v += 0.7;
    }
    if (!st.wasGround && onGround) {
      const impact = Zn(-st.lastVy * 0.06, 0, 0.6);
      st.jY.v -= impact;
      st.jP.v -= impact * 3.2;
      st.kR.v += (rand() - 0.5) * impact * 2;
    }
    st.wasGround = onGround;
    if (!onGround) st.lastVy = vy;

    ma(st.jY, onGround ? 0 : Zn(-vy * 0.0045, -0.02, 0.024), dt);
    ma(st.jP, onGround ? 0 : Zn(vy * 0.012, -0.06, 0.06), dt);
    ma(st.kZ, 0, dt);
    ma(st.kP, 0, dt);
    ma(st.kY, 0, dt);
    ma(st.kR, 0, dt);
    ma(st.bump, 0, dt);

    const mx = input.move ? input.move.x : 0;
    const my = input.move ? input.move.y : 0;
    const hipW = 1 - st.adsE;
    const adsW = st.adsE;
    const sprW = st.sprintT;
    const rldW = st.reloadW;
    const rckW = st.rackW;

    const px =
      bi(eu.p[0], qv.p[0], adsW) +
      tu.p[0] * sprW +
      nu.p[0] * rldW +
      bobX +
      Math.sin(swayTime * 0.85 + 1) * 0.0012 * swayMask -
      st.swY.x * 0.06 -
      mx * 0.004 * hipW -
      0.035 * insC;
    const py =
      bi(eu.p[1], qv.p[1], adsW) +
      tu.p[1] * sprW +
      nu.p[1] * rldW +
      bobY +
      Math.sin(swayTime * 1.7) * 0.0016 * swayMask +
      st.swP.x * 0.05 +
      st.jY.x +
      st.bump.x * 0.6 +
      0.045 * insC;
    const pz =
      bi(eu.p[2], qv.p[2], adsW) +
      tu.p[2] * sprW +
      nu.p[2] * rldW +
      st.kZ.x * 0.55 +
      my * 0.004 * hipW * (1 - sprW);
    const rx =
      eu.r[0] * hipW +
      tu.r[0] * sprW +
      nu.r[0] * rldW -
      0.16 * rckW +
      Math.sin(swayTime * 1.7 + 0.8) * 0.0035 * swayMask +
      Math.sin(2 * bp + 0.5) * 0.008 * bobScale +
      st.swP.x +
      st.jP.x +
      st.kP.x +
      st.bump.x * 1.5 +
      0.3 * insC;
    const ry =
      eu.r[1] * hipW +
      tu.r[1] * sprW +
      nu.r[1] * rldW +
      Math.sin(swayTime * 0.6) * 0.002 * swayMask +
      Math.sin(bp) * 0.01 * bobScale +
      st.swY.x +
      st.kY.x +
      0.18 * insC +
      0.25 * insB;
    const rz =
      eu.r[2] * hipW +
      tu.r[2] * sprW +
      nu.r[2] * rldW +
      0.62 * rckW +
      Math.sin(bp) * 0.014 * bobScale +
      st.swY.x * 0.7 -
      mx * 0.035 * hipW +
      st.kR.x -
      0.75 * insA +
      0.55 * insB +
      Math.sin(swayTime * 0.5) * 0.004 * swayMask;

    root.position.set(px, py, pz);
    root.rotation.set(rx, ry, rz, 'YXZ');
  }

  reset();
  return api;
}

export async function PC(ctx: GameContext): Promise<ShowcaseResult> {
  const weapon = await dm(ctx);
  ctx.weapon = weapon;
  const root = weapon.root as THREE.Group;
  const baseEye = new gi(0, 1.68, 4);
  const lookDirs: Record<string, [number, number, number]> = {
    south: [0.28, -0.01, 1],
    east: [1, 0, 0.25],
    north: [-0.2, -0.01, -1],
    west: [-1, 0, 0.1],
    nw: [-0.75, -0.01, -0.65],
  };
  const studioPoses: Record<string, [number, [number, number, number], [number, number, number], number]> = {
    side: [Math.PI, [1.12, 1.3, 0.11], [0, 1.235, 0.11], 30],
    right: [0, [1.12, 1.3, -0.11], [0, 1.235, -0.11], 30],
    top: [Math.PI * 0.86, [0.62, 1.8, -0.42], [0, 1.24, 0.12], 32],
    hands: [Math.PI, [0.4, 1.4, 0.02], [0.02, 1.215, 0.25], 30],
    rhand: [0, [0.36, 1.22, 0.27], [0.03, 1.16, 0.09], 30],
    muzzle: [Math.PI, [0.26, 1.37, 0.98], [0, 1.262, 0.44], 30],
    optic: [Math.PI, [0.2, 1.4, -0.26], [0, 1.31, 0.02], 30],
    lower: [Math.PI, [0.34, 1.26, 0.04], [0, 1.2, 0.03], 30],
  };
  const prevSetShot = window.__setShot;
  let activePose: string | null = null;

  function applyPose(pose: string, opts: Record<string, any> = {}): { cam: [number, number, number]; target: [number, number, number] } {
    activePose = pose;
    const stPose = studioPoses[pose];
    const input = ctx.input;
    const player = ctx.player;
    input.ads = false;
    input.fire = false;
    player.sprinting = false;
    player.speed = 0;
    weapon.debug.reloadT = null;
    weapon.debug.flash = false;
    weapon.debug.empty = false;
    weapon.debug.freeze = !!stPose;
    weapon.reset();

    let cam: [number, number, number];
    let target: [number, number, number];
    let fov: number;
    if (stPose) {
      ctx.scene.add(root);
      root.position.set(0, 1.25, 0);
      root.rotation.set(0, stPose[0], 0, 'YXZ');
      root.traverse((o) => o.layers.set(vf));
      cam = stPose[1];
      target = stPose[2];
      fov = stPose[3];
      if (opts.wt != null) {
        weapon.debug.reloadT = +opts.wt;
        weapon.debug.empty = !!opts.wempty;
      }
    } else {
      ctx.camera.add(root);
      root.traverse((o) => o.layers.set(zc));
      const d = lookDirs[opts.wlook] || lookDirs.south;
      cam = [baseEye.x, baseEye.y, baseEye.z];
      target = [baseEye.x + d[0] * 50, baseEye.y + d[1] * 50, baseEye.z + d[2] * 50];
      fov = 74;
      if (pose === 'ads') {
        input.ads = true;
        fov = 52;
      }
      if (pose === 'sprint') {
        player.sprinting = true;
        player.speed = 6;
      }
      if (pose === 'fire') {
        weapon.debug.flash = true;
        if (opts.wads) {
          input.ads = true;
          fov = 52;
        }
      }
      if (pose === 'reload' || pose === 'empty') {
        weapon.debug.reloadT = opts.wt != null ? +opts.wt : 0.62;
        weapon.debug.empty = pose === 'empty';
      }
      if (pose === 'empty') weapon.ammo = 0;
    }

    weapon.snap();
    weapon.update(0.016);
    weapon.snap();
    if (prevSetShot) {
      prevSetShot({
        cam: opts.cam || [...cam, ...target].join(','),
        fov: opts.fov || fov,
        exposure: opts.exposure,
      });
    }
    return { cam, target };
  }

  window.__setShot = (spec) => {
    if (spec && spec.wpose) applyPose(spec.wpose, spec);
    else if (prevSetShot) prevSetShot(spec);
  };

  const init = applyPose(ctx.params.wpose || 'hip', ctx.params);
  return {
    cam: init.cam,
    target: init.target,
    update(dt: number) {
      weapon.update(dt);
      if (activePose === 'fire') weapon.debug.flash = true;
    },
  };
}

export { dm as createWeapon, PC as showcase };
