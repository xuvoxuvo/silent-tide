/**
 * 26-prop Ori x Fe sculpted origami asset builders:
 *  - Slender curved asymmetrical pines, twisted overhanging pines, deadwood snags, shelf fungi, surface roots
 *  - Moss-draped fallen hollow log bridge, crumbling Nordic rune stone archway, corrupted totem ruins
 *  - Multi-leaflet serrated ferns, brook reeds & cattails, bioluminescent berry shrubs, drooping fairy bell-flowers,
 *    floating water lilies, glowing mushroom clusters, fallen twigs & glowing leaf litter
 *
 * 《Ori × Fe》26 类折纸生态与叙事道具构建库（全部纯代码程序化几何 + 顶点风摆与拨草属性）。
 */

import * as THREE from 'three';
import { hexRgb, lerpRgb, type OrigamiMeshBuilder, type RgbTriple } from '../geo/fe-geo.js';

export const FE_PAL = {
  barkDark: hexRgb(0x0b0a22),
  barkMid: hexRgb(0x1b1944),
  barkSilver: hexRgb(0x3a4a78),
  pineInner: hexRgb(0x0c1438),
  pineOuter: hexRgb(0x183c68),
  pineNotch: hexRgb(0x102148),
  pineTip: hexRgb(0x3a8fb5),
  farInner: hexRgb(0x181542),
  farOuter: hexRgb(0x2d3272),
  farTip: hexRgb(0x4b5c9e),
  mossDark: hexRgb(0x112b42),
  mossJade: hexRgb(0x28787a),
  slateDark: hexRgb(0x131636),
  slateLight: hexRgb(0x304875),
  fernBase: hexRgb(0x0c1942),
  fernTip: hexRgb(0x30c6de),
  reedBase: hexRgb(0x0a1c3c),
  reedTip: hexRgb(0x28b8cc),
  shrubBase: hexRgb(0x101842),
  shrubTop: hexRgb(0x1f4b6e),
  glowCyan: hexRgb(0x26eeff),
  glowPearl: hexRgb(0xbcf6ff),
  glowMagenta: hexRgb(0xff42c8),
  glowGold: hexRgb(0xffcc48),
  glowCrimson: hexRgb(0xff3818),
  mushCapBot: hexRgb(0x1e0f42),
  mushCapTop: hexRgb(0x48227a),
};

export interface PinePalette {
  trunkBot: RgbTriple;
  trunkTop: RgbTriple;
  inner: RgbTriple;
  outer: RgbTriple;
  notch: RgbTriple;
  apex: RgbTriple;
}

/**
 * Slender, curved asymmetrical Nordic pine (7-9 narrow jagged tiers + optional glowing shelf fungi).
 */
export function addSlenderCurvedPine(
  solidB: OrigamiMeshBuilder,
  glowB: OrigamiMeshBuilder | null,
  x: number,
  y0: number,
  z: number,
  height: number,
  curveX: number,
  curveZ: number,
  pal: PinePalette,
  rng: () => number,
  distScale = 1,
): void {
  const segs = 3;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const bend = t * t;
    pts.push(new THREE.Vector3(x + curveX * bend * height, y0 + t * height, z + curveZ * bend * height));
  }
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    solidB.addTaperedPrism({
      start: pts[i],
      end: pts[i + 1],
      r0: height * (0.036 - t0 * 0.026) * distScale,
      r1: height * (0.036 - t1 * 0.026) * distScale,
      sides: 5,
      col0: lerpRgb(pal.trunkBot, pal.trunkTop, t0),
      col1: lerpRgb(pal.trunkBot, pal.trunkTop, t1),
      sway0: t0 * 0.04,
      sway1: t1 * 0.08,
    });
  }

  // Optional tree-trunk glowing shelf fungi on near/mid trunks
  if (glowB && height > 9 && rng() < 0.36) {
    const ang = rng() * Math.PI * 2;
    const tr = height * 0.032;
    for (let s = 0; s < 3; s++) {
      const sy = y0 + 1.0 + s * 0.36 + rng() * 0.15;
      const sx = x + Math.cos(ang + s * 0.45) * (tr + 0.12);
      const sz = z + Math.sin(ang + s * 0.45) * (tr + 0.12);
      glowB.addOrigamiCrownTier({
        center: new THREE.Vector3(sx, sy, sz),
        radius: 0.24 - s * 0.04,
        height: 0.08,
        points: 4,
        notch: 0.85,
        droop: 0.03,
        colApex: FE_PAL.glowCyan,
        colOuter: FE_PAL.glowPearl,
        colNotch: FE_PAL.glowCyan,
        colInner: FE_PAL.glowCyan,
      });
    }
  }

  const tiers = height < 5.5 ? 4 : 6 + Math.floor(rng() * 3);
  for (let t = 0; t < tiers; t++) {
    const frac = 0.22 + (t / Math.max(1, tiers - 1)) * 0.72;
    const bend = frac * frac;
    const cx = x + curveX * bend * height + (rng() - 0.5) * 0.24;
    const cz = z + curveZ * bend * height + (rng() - 0.5) * 0.24;
    const cy = y0 + height * frac;
    // Much slenderer, more graceful Nordic silhouette than broad cones
    const rad = height * (0.215 - frac * 0.145) * (0.84 + rng() * 0.32) * distScale;
    const tierH = (height / tiers) * (1.35 + rng() * 0.25);

    solidB.addOrigamiCrownTier({
      center: new THREE.Vector3(cx, cy, cz),
      radius: rad,
      height: tierH,
      points: 6 + (t % 2),
      notch: 0.48,
      droop: rad * 0.36,
      colApex: pal.apex,
      colOuter: lerpRgb(pal.inner, pal.outer, 0.5 + frac * 0.5),
      colNotch: pal.notch,
      colInner: pal.inner,
      swayBase: 0.03 + frac * 0.07,
      swayTip: 0.08 + frac * 0.22,
      tiltX: curveX * 0.3,
      tiltZ: curveZ * 0.3,
      yaw: rng() * Math.PI * 2,
      rng,
    });
  }
}

/**
 * Gnarled ancient overhanging pine leaning gracefully over brook banks.
 */
export function addTwistedOverhangingPine(
  solidB: OrigamiMeshBuilder,
  x: number,
  y0: number,
  z: number,
  leanDirX: number,
  leanDirZ: number,
  height: number,
  rng: () => number,
): void {
  const len = Math.hypot(leanDirX, leanDirZ) || 1;
  const dx = leanDirX / len;
  const dz = leanDirZ / len;
  const p0 = new THREE.Vector3(x, y0 - 0.2, z);
  const p1 = new THREE.Vector3(x + dx * 1.1, y0 + height * 0.34, z + dz * 1.1);
  const p2 = new THREE.Vector3(x + dx * 2.5, y0 + height * 0.68, z + dz * 2.5);
  const p3 = new THREE.Vector3(x + dx * 3.8, y0 + height * 0.96, z + dz * 3.8);

  solidB.addTaperedPrism({ start: p0, end: p1, r0: 0.44, r1: 0.3, sides: 6, col0: FE_PAL.barkDark, col1: FE_PAL.barkMid, twist: 0.3 });
  solidB.addTaperedPrism({ start: p1, end: p2, r0: 0.3, r1: 0.2, sides: 6, col0: FE_PAL.barkMid, col1: FE_PAL.barkSilver, twist: 0.25 });
  solidB.addTaperedPrism({ start: p2, end: p3, r0: 0.2, r1: 0.09, sides: 5, col0: FE_PAL.barkMid, col1: FE_PAL.barkSilver, sway0: 0.05, sway1: 0.14 });

  // Exposed surface roots gripping bank
  for (let r = 0; r < 3; r++) {
    const a = Math.atan2(-dz, -dx) + (r - 1) * 0.85;
    solidB.addTaperedPrism({
      start: new THREE.Vector3(x + Math.cos(a) * 1.8, y0 - 0.35, z + Math.sin(a) * 1.8),
      end: new THREE.Vector3(x, y0 + 0.75, z),
      r0: 0.22,
      r1: 0.28,
      sides: 5,
      col0: FE_PAL.barkDark,
      col1: FE_PAL.barkMid,
    });
  }

  // Asymmetrical clustered foliage clouds along upper leaning bough
  const clouds = [p1.clone().lerp(p2, 0.75), p2, p2.clone().lerp(p3, 0.55), p3];
  clouds.forEach((c, idx) => {
    solidB.addOrigamiCrownTier({
      center: c.clone().add(new THREE.Vector3(0, -0.3, 0)),
      radius: 2.35 - idx * 0.34,
      height: 1.7 - idx * 0.18,
      points: 6,
      notch: 0.52,
      droop: 0.55,
      colApex: FE_PAL.pineTip,
      colOuter: FE_PAL.pineOuter,
      colNotch: FE_PAL.pineNotch,
      colInner: FE_PAL.pineInner,
      swayBase: 0.06,
      swayTip: 0.22,
      yaw: idx * 0.9 + rng(),
      rng,
    });
  });
}

/**
 * Silvery weathered deadwood snag & broken branches.
 */
export function addDeadwoodSnag(
  solidB: OrigamiMeshBuilder,
  x: number,
  y0: number,
  z: number,
  height: number,
  yaw: number,
): void {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const p0 = new THREE.Vector3(x, y0 - 0.15, z);
  const p1 = new THREE.Vector3(x + cos * 0.35, y0 + height * 0.55, z + sin * 0.35);
  const p2 = new THREE.Vector3(x + cos * 0.85, y0 + height, z + sin * 0.85);
  solidB.addTaperedPrism({ start: p0, end: p1, r0: 0.36, r1: 0.22, sides: 6, col0: FE_PAL.barkDark, col1: FE_PAL.barkSilver, twist: 0.2 });
  solidB.addTaperedPrism({ start: p1, end: p2, r0: 0.22, r1: 0.07, sides: 5, col0: FE_PAL.barkMid, col1: FE_PAL.barkSilver, capTop: true });
  // Broken fork branch
  solidB.addTaperedPrism({
    start: p1,
    end: new THREE.Vector3(p1.x - sin * 1.15, p1.y + height * 0.32, p1.z + cos * 1.15),
    r0: 0.14,
    r1: 0.04,
    sides: 4,
    col0: FE_PAL.barkMid,
    col1: FE_PAL.barkSilver,
    capTop: true,
  });
}

/**
 * Moss-draped fallen hollow log bridge spanning diagonally across the dark sapphire brook.
 */
export function addFallenLogBridge(
  solidB: OrigamiMeshBuilder,
  glowB: OrigamiMeshBuilder,
  start: THREE.Vector3,
  end: THREE.Vector3,
  rng: () => number,
): void {
  const mid = start.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.34, 0));
  solidB.addTaperedPrism({
    start,
    end: mid,
    r0: 0.72,
    r1: 0.56,
    sides: 7,
    col0: FE_PAL.barkDark,
    col1: FE_PAL.barkMid,
    twist: 0.22,
    rng,
    jitter: 0.12,
  });
  solidB.addTaperedPrism({
    start: mid,
    end,
    r0: 0.56,
    r1: 0.44,
    sides: 7,
    col0: FE_PAL.barkMid,
    col1: FE_PAL.barkDark,
    twist: 0.18,
    rng,
    jitter: 0.12,
    capTop: true,
  });

  // Cool jade-indigo moss carpet draped across the log crest
  const mossA = start.clone().lerp(mid, 0.45).add(new THREE.Vector3(0, 0.46, 0));
  const mossB = mid.clone().lerp(end, 0.58).add(new THREE.Vector3(0, 0.4, 0));
  solidB.addTaperedPrism({
    start: mossA,
    end: mossB,
    r0: 0.34,
    r1: 0.26,
    sides: 5,
    col0: FE_PAL.mossDark,
    col1: FE_PAL.mossJade,
  });

  // Broken side snags + glowing shelf fungi clinging to the damp log
  const snagBase = start.clone().lerp(mid, 0.65).add(new THREE.Vector3(0, 0.3, 0));
  solidB.addTaperedPrism({
    start: snagBase,
    end: snagBase.clone().add(new THREE.Vector3(-0.7, 0.85, 0.55)),
    r0: 0.14,
    r1: 0.04,
    sides: 4,
    col0: FE_PAL.barkMid,
    col1: FE_PAL.barkSilver,
    capTop: true,
  });

  for (let i = 0; i < 5; i++) {
    const t = 0.2 + i * 0.15;
    const p = t < 0.5 ? start.clone().lerp(mid, t * 2) : mid.clone().lerp(end, (t - 0.5) * 2);
    glowB.addOrigamiCrownTier({
      center: p.add(new THREE.Vector3((i % 2 === 0 ? 1 : -1) * 0.48, 0.12, 0.22)),
      radius: 0.22 + (i % 2) * 0.08,
      height: 0.08,
      points: 4,
      notch: 0.85,
      droop: 0.03,
      colApex: FE_PAL.glowCyan,
      colOuter: FE_PAL.glowPearl,
      colNotch: FE_PAL.glowCyan,
      colInner: FE_PAL.glowCyan,
    });
  }
}

/**
 * Ancient crumbling Nordic rune stone archway — static masonry + separate glowing rune geometry for sing awakening.
 */
export function addRuneStoneArchway(
  solidB: OrigamiMeshBuilder,
  runeB: OrigamiMeshBuilder,
  center: THREE.Vector3,
  yaw: number,
  rng: () => number,
): void {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const toW = (lx: number, ly: number, lz: number): THREE.Vector3 =>
    new THREE.Vector3(center.x + lx * cos - lz * sin, center.y + ly, center.z + lx * sin + lz * cos);

  // Left & right slightly leaning faceted slate pillars
  solidB.addTaperedPrism({
    start: toW(-2.0, -0.3, 0),
    end: toW(-1.72, 2.85, 0.05),
    r0: 0.62,
    r1: 0.48,
    sides: 5,
    col0: FE_PAL.slateDark,
    col1: FE_PAL.slateLight,
    twist: 0.1,
    rng,
    jitter: 0.12,
  });
  solidB.addTaperedPrism({
    start: toW(2.0, -0.3, 0),
    end: toW(1.68, 2.75, -0.05),
    r0: 0.6,
    r1: 0.46,
    sides: 5,
    col0: FE_PAL.slateDark,
    col1: FE_PAL.slateLight,
    twist: -0.1,
    rng,
    jitter: 0.12,
  });

  // 5-segment curved keystone arch
  const archPts = [
    toW(-1.72, 2.75, 0),
    toW(-1.15, 3.85, 0),
    toW(0, 4.32, 0),
    toW(1.15, 3.82, 0),
    toW(1.68, 2.68, 0),
  ];
  for (let i = 0; i < archPts.length - 1; i++) {
    solidB.addTaperedPrism({
      start: archPts[i],
      end: archPts[i + 1],
      r0: 0.46,
      r1: 0.46,
      sides: 5,
      col0: FE_PAL.slateLight,
      col1: i === 1 || i === 2 ? FE_PAL.mossJade : FE_PAL.slateLight,
      rng,
      jitter: 0.09,
    });
  }

  // Moss cap perched on top keystone + fallen rubble stones at pillar bases
  solidB.addRockFacet({ center: toW(0, 4.62, 0), rx: 1.05, ry: 0.34, rz: 0.58, detail: 1, colBottom: FE_PAL.mossDark, colTop: FE_PAL.mossJade, rng });
  solidB.addRockFacet({ center: toW(-2.45, 0.25, 0.45), rx: 0.65, ry: 0.45, rz: 0.55, detail: 1, colBottom: FE_PAL.slateDark, colTop: FE_PAL.slateLight, rng });
  solidB.addRockFacet({ center: toW(2.4, 0.22, -0.35), rx: 0.58, ry: 0.4, rz: 0.5, detail: 1, colBottom: FE_PAL.slateDark, colTop: FE_PAL.slateLight, rng });

  // Carved glowing Nordic runes along both faces of pillars & keystone
  const runeCoords: Array<[number, number, number]> = [
    [-1.82, 1.15, 0.44],
    [-1.76, 2.05, 0.42],
    [-0.95, 3.72, 0.4],
    [0.0, 4.18, 0.42],
    [0.95, 3.7, 0.4],
    [1.76, 1.98, 0.42],
    [1.82, 1.08, 0.44],
  ];
  for (const [rx, ry, rz] of runeCoords) {
    runeB.addCrystalShard({
      base: toW(rx, ry - 0.26, rz),
      dir: new THREE.Vector3(0, 1, 0),
      length: 0.52,
      radius: 0.075,
      sides: 4,
      colBase: FE_PAL.glowCyan,
      colTip: FE_PAL.glowPearl,
    });
    runeB.addCrystalShard({
      base: toW(rx, ry - 0.26, -rz),
      dir: new THREE.Vector3(0, 1, 0),
      length: 0.52,
      radius: 0.075,
      sides: 4,
      colBase: FE_PAL.glowCyan,
      colTip: FE_PAL.glowPearl,
    });
  }
}

/**
 * Multi-leaflet serrated origami fern frond (curved rachis + 4 leaflet pairs with progressive sway).
 */
export function addSerratedFernFrond(
  builder: OrigamiMeshBuilder,
  base: THREE.Vector3,
  yaw: number,
  length: number,
  arch: number,
): void {
  const dx = Math.sin(yaw);
  const dz = Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);

  const pairs = 4;
  for (let i = 0; i < pairs; i++) {
    const t0 = i / pairs;
    const t1 = (i + 1) / pairs;
    const w = length * (0.28 - t0 * 0.18);
    const y0 = Math.sin(t0 * Math.PI * 0.72) * arch;
    const y1 = Math.sin(t1 * Math.PI * 0.72) * arch;
    const c0 = new THREE.Vector3(base.x + dx * length * t0, base.y + y0, base.z + dz * length * t0);
    const c1 = new THREE.Vector3(base.x + dx * length * t1, base.y + y1, base.z + dz * length * t1);

    const tipL = new THREE.Vector3(
      c0.x + dx * length * 0.16 - rx * w,
      c0.y + (y1 - y0) * 0.65 + 0.04,
      c0.z + dz * length * 0.16 - rz * w,
    );
    const tipR = new THREE.Vector3(
      c0.x + dx * length * 0.16 + rx * w,
      c0.y + (y1 - y0) * 0.65 + 0.04,
      c0.z + dz * length * 0.16 + rz * w,
    );

    const col0 = lerpRgb(FE_PAL.fernBase, FE_PAL.fernTip, t0 * 0.85);
    const col1 = lerpRgb(FE_PAL.fernBase, FE_PAL.fernTip, Math.min(1, t1 * 1.05));
    const sw0 = 0.08 + t0 * 0.28;
    const sw1 = 0.08 + t1 * 0.34;
    builder.addTri(c0, c1, tipL, col0, col1, col1, sw0, sw1, sw1);
    builder.addTri(c0, tipR, c1, col0, col1, col1, sw0, sw1, sw1);
  }
}

/**
 * Brookside glowing reeds & cattails clustering along water banks.
 */
export function addBrookReedsCluster(
  solidB: OrigamiMeshBuilder,
  glowB: OrigamiMeshBuilder,
  center: THREE.Vector3,
  count: number,
  rng: () => number,
): void {
  for (let i = 0; i < count; i++) {
    const ox = (rng() - 0.5) * 0.85;
    const oz = (rng() - 0.5) * 0.85;
    const h = 0.85 + rng() * 0.85;
    const yaw = rng() * Math.PI * 2;
    const base = new THREE.Vector3(center.x + ox, center.y - 0.08, center.z + oz);
    solidB.addBlade(base, yaw, 0.25 + rng() * 0.22, 0.095, h, FE_PAL.reedBase, FE_PAL.reedTip, 0.32);

    // Every 3rd blade carries a glowing cattail head
    if (i % 3 === 0) {
      const tip = new THREE.Vector3(base.x + Math.sin(yaw) * 0.16, base.y + h * 0.78, base.z + Math.cos(yaw) * 0.16);
      glowB.addCrystalShard({
        base: tip,
        dir: new THREE.Vector3(Math.sin(yaw) * 0.18, 0.96, Math.cos(yaw) * 0.18).normalize(),
        length: 0.28,
        radius: 0.055,
        sides: 5,
        colBase: i % 6 === 0 ? FE_PAL.glowMagenta : FE_PAL.glowCyan,
        colTip: FE_PAL.glowPearl,
        sway: 0.32,
      });
    }
  }
}

/**
 * Low angular origami shrub dotted with tiny glowing Ori berries.
 */
export function addBerryShrub(
  solidB: OrigamiMeshBuilder,
  glowB: OrigamiMeshBuilder,
  center: THREE.Vector3,
  radius: number,
  rng: () => number,
): void {
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + rng();
    const ox = Math.cos(a) * radius * 0.32;
    const oz = Math.sin(a) * radius * 0.32;
    solidB.addOrigamiCrownTier({
      center: new THREE.Vector3(center.x + ox, center.y + 0.05, center.z + oz),
      radius: radius * (0.72 + rng() * 0.25),
      height: radius * (0.68 + rng() * 0.2),
      points: 5,
      notch: 0.65,
      droop: 0.12,
      colApex: FE_PAL.shrubTop,
      colOuter: FE_PAL.shrubTop,
      colNotch: FE_PAL.shrubBase,
      colInner: FE_PAL.shrubBase,
      swayBase: 0.08,
      swayTip: 0.22,
      yaw: a,
      rng,
    });
  }
  const berryCol = rng() < 0.32 ? FE_PAL.glowMagenta : FE_PAL.glowCyan;
  for (let b = 0; b < 5; b++) {
    const a = rng() * Math.PI * 2;
    const r = radius * (0.4 + rng() * 0.42);
    glowB.addCrystalShard({
      base: new THREE.Vector3(center.x + Math.cos(a) * r, center.y + radius * (0.28 + rng() * 0.35), center.z + Math.sin(a) * r),
      dir: new THREE.Vector3(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize(),
      length: 0.14,
      radius: 0.055,
      sides: 4,
      colBase: berryCol,
      colTip: FE_PAL.glowPearl,
      sway: 0.2,
    });
  }
}

/**
 * Gracefully arched drooping fairy bell-flower (hanging downward like Nordic bluebells).
 */
export function addDroopingBellFlower(
  solidB: OrigamiMeshBuilder,
  glowB: OrigamiMeshBuilder,
  base: THREE.Vector3,
  yaw: number,
  height: number,
  isMagenta: boolean,
): void {
  const dx = Math.sin(yaw);
  const dz = Math.cos(yaw);
  const mid = new THREE.Vector3(base.x + dx * height * 0.25, base.y + height * 0.72, base.z + dz * height * 0.25);
  const arch = new THREE.Vector3(base.x + dx * height * 0.62, base.y + height * 0.94, base.z + dz * height * 0.62);
  const hang = new THREE.Vector3(base.x + dx * height * 0.74, base.y + height * 0.76, base.z + dz * height * 0.74);

  solidB.addTaperedPrism({ start: base, end: mid, r0: 0.04, r1: 0.028, sides: 4, col0: FE_PAL.fernBase, col1: FE_PAL.fernTip, sway0: 0, sway1: 0.16 });
  solidB.addTaperedPrism({ start: mid, end: arch, r0: 0.028, r1: 0.02, sides: 4, col0: FE_PAL.fernTip, col1: FE_PAL.fernTip, sway0: 0.16, sway1: 0.28 });
  solidB.addTaperedPrism({ start: arch, end: hang, r0: 0.02, r1: 0.015, sides: 4, col0: FE_PAL.fernTip, col1: FE_PAL.fernTip, sway0: 0.28, sway1: 0.32 });

  const petalBase = isMagenta ? FE_PAL.glowMagenta : FE_PAL.glowCyan;
  const petalRim = isMagenta ? hexRgb(0xff8ee8) : FE_PAL.glowPearl;
  // 5 downward-flaring lantern petals
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2 + yaw;
    const dir = new THREE.Vector3(Math.cos(a) * 0.44, -0.88, Math.sin(a) * 0.44).normalize();
    glowB.addCrystalShard({
      base: hang,
      dir,
      length: 0.34,
      radius: 0.1,
      sides: 4,
      colBase: petalBase,
      colTip: petalRim,
      sway: 0.32,
    });
  }
  // Golden glowing stamen hanging inside bell
  glowB.addCrystalShard({
    base: hang,
    dir: new THREE.Vector3(0, -1, 0),
    length: 0.24,
    radius: 0.055,
    sides: 4,
    colBase: FE_PAL.glowGold,
    colTip: [1.4, 1.32, 0.85],
    sway: 0.34,
  });
}

/**
 * Floating luminous origami water lily pad + glowing pearl blossom resting on the brook.
 */
export function addWaterLily(
  solidB: OrigamiMeshBuilder,
  glowB: OrigamiMeshBuilder,
  x: number,
  waterY: number,
  z: number,
  radius: number,
  yaw: number,
): void {
  solidB.addOrigamiCrownTier({
    center: new THREE.Vector3(x, waterY + 0.015, z),
    radius,
    height: 0.03,
    points: 6,
    notch: 0.86,
    droop: 0.01,
    colApex: FE_PAL.mossJade,
    colOuter: FE_PAL.mossDark,
    colNotch: FE_PAL.mossDark,
    colInner: FE_PAL.mossDark,
    yaw,
  });
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2 + yaw;
    glowB.addCrystalShard({
      base: new THREE.Vector3(x, waterY + 0.04, z),
      dir: new THREE.Vector3(Math.cos(a) * 0.65, 0.72, Math.sin(a) * 0.65).normalize(),
      length: radius * 0.58,
      radius: radius * 0.18,
      sides: 4,
      colBase: FE_PAL.glowCyan,
      colTip: FE_PAL.glowPearl,
    });
  }
}

/**
 * Broken corrupted monolith ruin near the Silent Ones watchpost.
 */
export function addCorruptedTotemRuin(
  solidB: OrigamiMeshBuilder,
  glowB: OrigamiMeshBuilder,
  base: THREE.Vector3,
  yaw: number,
): void {
  const dx = Math.sin(yaw);
  const dz = Math.cos(yaw);
  solidB.addTaperedPrism({
    start: base.clone().add(new THREE.Vector3(0, -0.1, 0)),
    end: base.clone().add(new THREE.Vector3(dx * 0.45, 1.45, dz * 0.45)),
    r0: 0.5,
    r1: 0.34,
    sides: 5,
    col0: FE_PAL.barkDark,
    col1: FE_PAL.slateDark,
    capTop: true,
  });
  // Fallen upper monolith half lying beside it
  solidB.addTaperedPrism({
    start: base.clone().add(new THREE.Vector3(dx * 0.8, 0.25, dz * 0.8)),
    end: base.clone().add(new THREE.Vector3(dx * 2.2, 0.14, dz * 2.2)),
    r0: 0.34,
    r1: 0.24,
    sides: 5,
    col0: FE_PAL.slateDark,
    col1: FE_PAL.barkDark,
    capTop: true,
  });
  // Crimson corruption shard piercing the broken base
  glowB.addCrystalShard({
    base: base.clone().add(new THREE.Vector3(dx * 0.15, 0.55, dz * 0.15)),
    dir: new THREE.Vector3(-dx * 0.45, 0.85, -dz * 0.45).normalize(),
    length: 1.15,
    radius: 0.12,
    sides: 4,
    colBase: FE_PAL.glowCrimson,
    colTip: FE_PAL.glowGold,
  });
}

/**
 * Scattered small fallen twigs & glowing fallen leaf litter on the forest floor.
 */
export function addFallenTwigAndLeaves(
  solidB: OrigamiMeshBuilder,
  glowB: OrigamiMeshBuilder,
  pos: THREE.Vector3,
  yaw: number,
): void {
  const dx = Math.sin(yaw);
  const dz = Math.cos(yaw);
  solidB.addTaperedPrism({
    start: pos.clone().add(new THREE.Vector3(-dx * 0.5, 0.06, -dz * 0.5)),
    end: pos.clone().add(new THREE.Vector3(dx * 0.65, 0.12, dz * 0.65)),
    r0: 0.065,
    r1: 0.025,
    sides: 4,
    col0: FE_PAL.barkDark,
    col1: FE_PAL.barkSilver,
    capTop: true,
  });
  glowB.addBlade(pos.clone().add(new THREE.Vector3(0.2, 0.04, -0.15)), yaw + 0.9, 0.26, 0.1, 0.05, FE_PAL.glowCyan, FE_PAL.glowPearl, 0.06);
}
