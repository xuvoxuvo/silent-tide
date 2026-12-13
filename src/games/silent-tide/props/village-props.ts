/**
 * High-Craft Sculpted Nordic Origami Architecture & Sanctuary Prop Library for 《无声之潮 / The Silent Tide》 (`silent-tide`).
 * Eliminates all bare whitebox primitives with multi-part craftsmanship:
 *  - Multi-layer Nordic timber-frame cottages (stone plinth, porch steps & canopy, rafters, mullioned windows,
 *    flowerboxes, stacked stone chimney)
 *  - Roofed stone village well with windlass & hanging bucket
 *  - Multi-tiered octagonal dry fountain with inlaid Ancient Fish Emblem
 *  - Fortified twin-tower locked gate with wrought-iron portcullis & criss-crossed chains
 *  - Sculpted mossy rune stepping stones, wooden handcart, oak barrels, garden fences, iron-arm street lanterns
 *  - Multi-layered bowed hooded origami villagers & ethereal Spirit Girl figure
 *
 * 《无声之潮》高精北欧折纸建筑、村落家具、雕纹踏石与角色剪影资产库。
 */

import * as THREE from 'three';
import { hexRgb, lerpRgb, OrigamiMeshBuilder, type RgbTriple } from '../../fe/geo/fe-geo.js';
import { FE_PAL } from '../../fe/props/fe-props-lib.js';
import { addDiamondFacet } from '../core/stylizer.js';

export const VILLAGE_PAL = {
  plinthDark: hexRgb(0x161e34),
  plinthLight: hexRgb(0x324163),
  plasterDark: hexRgb(0x1e2742),
  plasterMid: hexRgb(0x2d3b5e),
  plasterLight: hexRgb(0x3e4f78),
  timberDark: hexRgb(0x121728),
  timberMid: hexRgb(0x252e47),
  roofDark: hexRgb(0x10172b),
  roofMid: hexRgb(0x202d4d),
  roofFrost: hexRgb(0x3b4f78),
  ironDark: hexRgb(0x0c101d),
  ironEdge: hexRgb(0x26324d),
  cobbleDark: hexRgb(0x19233b),
  cobbleTop: hexRgb(0x33466b),
  amberDim: hexRgb(0xd99646, 0.9),
  amberWarm: hexRgb(0xffd788, 1.15),
  cloakDark: hexRgb(0x181f33),
  cloakMid: hexRgb(0x323e5c),
  cloakLight: hexRgb(0x526185),
};

function makeLocalFrame(x: number, y: number, z: number, yaw: number) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return (lx: number, ly: number, lz: number): THREE.Vector3 =>
    new THREE.Vector3(x + lx * cos - lz * sin, y + ly, z + lx * sin + lz * cos);
}

export interface CottageResult {
  chimneyTop: THREE.Vector3;
  porchLightPos: THREE.Vector3;
}

/**
 * Multi-layered Nordic timber-frame origami cottage with stone plinth, timber framing, overhanging pitched
 * roof + eaves, wooden front porch canopy & steps, mullioned glowing windows, flowerboxes, and stone chimney.
 */
export function addNordicCottage(
  bodyB: OrigamiMeshBuilder,
  glowB: OrigamiMeshBuilder,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  yaw: number,
  rng: () => number,
): CottageResult {
  const toW = makeLocalFrame(x, y, z, yaw);
  const plinthH = 0.52;

  // 1. Raised chamfered stone plinth foundation + mossy base corner stones
  bodyB.addBoxPrism(toW(0, -0.25, 0), w + 0.45, plinthH + 0.25, d + 0.45, VILLAGE_PAL.plinthDark, VILLAGE_PAL.plinthLight, 0, 0, yaw);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      bodyB.addRockFacet({
        center: toW(sx * (w * 0.5 + 0.25), 0.14, sz * (d * 0.5 + 0.2)),
        rx: 0.42,
        ry: 0.24,
        rz: 0.38,
        detail: 0,
        colBottom: VILLAGE_PAL.plinthDark,
        colTop: FE_PAL.mossJade,
        rng,
      });
    }
  }

  // 2. Main plaster walls resting atop plinth
  bodyB.addBoxPrism(toW(0, plinthH, 0), w, h, d, VILLAGE_PAL.plasterDark, VILLAGE_PAL.plasterLight, 0, 0, yaw);

  // 3. Exposed Nordic timber framing (4 corner columns + mid horizontal belt + top wall plate)
  const beamT = 0.22;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      bodyB.addBoxPrism(
        toW(sx * (w * 0.5 - 0.04), plinthH, sz * (d * 0.5 - 0.04)),
        beamT,
        h + 0.08,
        beamT,
        VILLAGE_PAL.timberDark,
        VILLAGE_PAL.timberMid,
        0,
        0,
        yaw,
      );
    }
  }
  // Horizontal timber stringcourse along front & sides
  bodyB.addBoxPrism(toW(0, plinthH + h * 0.58, d * 0.5 + 0.04), w + 0.16, 0.16, 0.12, VILLAGE_PAL.timberDark, VILLAGE_PAL.timberMid, 0, 0, yaw);
  bodyB.addBoxPrism(toW(0, plinthH + h - 0.12, d * 0.5 + 0.04), w + 0.2, 0.18, 0.14, VILLAGE_PAL.timberDark, VILLAGE_PAL.timberMid, 0, 0, yaw);

  // 4. Steep overhanging origami gable roof with thick eave overhang & carved ridge beam
  const roofBase = plinthH + h - 0.14;
  const hw = w * 0.62;
  const hd = d * 0.6;
  const rh = h * 0.72;
  const pFL = toW(-hw, roofBase, hd);
  const pFR = toW(hw, roofBase, hd);
  const pBL = toW(-hw, roofBase, -hd);
  const pBR = toW(hw, roofBase, -hd);
  const ridgeF = toW(0, roofBase + rh, hd * 1.04);
  const ridgeB = toW(0, roofBase + rh, -hd * 1.04);

  bodyB.addQuad(pFL, ridgeF, ridgeB, pBL, VILLAGE_PAL.roofDark, VILLAGE_PAL.roofFrost, VILLAGE_PAL.roofFrost, VILLAGE_PAL.roofDark);
  bodyB.addQuad(pFR, pBR, ridgeB, ridgeF, VILLAGE_PAL.roofDark, VILLAGE_PAL.roofDark, VILLAGE_PAL.roofFrost, VILLAGE_PAL.roofFrost);
  // Gable triangular end walls
  bodyB.addTri(toW(-w * 0.5, roofBase + 0.08, d * 0.5), toW(w * 0.5, roofBase + 0.08, d * 0.5), toW(0, roofBase + rh - 0.06, d * 0.5), VILLAGE_PAL.plasterMid, VILLAGE_PAL.plasterMid, VILLAGE_PAL.plasterLight);
  bodyB.addTri(toW(w * 0.5, roofBase + 0.08, -d * 0.5), toW(-w * 0.5, roofBase + 0.08, -d * 0.5), toW(0, roofBase + rh - 0.06, -d * 0.5), VILLAGE_PAL.plasterMid, VILLAGE_PAL.plasterMid, VILLAGE_PAL.plasterLight);
  // Crown ridge beam & decorative gable finial
  bodyB.addTaperedPrism({ start: ridgeB, end: ridgeF, r0: 0.16, r1: 0.16, sides: 5, col0: VILLAGE_PAL.timberMid, col1: VILLAGE_PAL.roofFrost });
  bodyB.addBoxPrism(toW(0, roofBase + rh * 0.52, d * 0.51), 0.52, 0.58, 0.12, VILLAGE_PAL.timberDark, VILLAGE_PAL.timberMid, 0, 0, yaw);
  glowB.addBoxPrism(toW(0, roofBase + rh * 0.55, d * 0.56), 0.34, 0.4, 0.06, VILLAGE_PAL.amberDim, VILLAGE_PAL.amberWarm, 0, 0, yaw);

  // 5. Front wooden porch deck, stone steps, timber posts & pitched porch awning
  const porchZ = d * 0.5 + 0.85;
  bodyB.addBoxPrism(toW(0, 0, porchZ), w * 0.62, plinthH, 1.55, VILLAGE_PAL.timberDark, VILLAGE_PAL.timberMid, 0, 0, yaw);
  bodyB.addBoxPrism(toW(0, 0, porchZ + 0.95), 1.75, plinthH * 0.52, 0.65, VILLAGE_PAL.plinthDark, VILLAGE_PAL.plinthLight, 0, 0, yaw);
  for (const px of [-w * 0.27, w * 0.27]) {
    bodyB.addBoxPrism(toW(px, plinthH, porchZ + 0.55), 0.16, 2.25, 0.16, VILLAGE_PAL.timberDark, VILLAGE_PAL.timberMid, 0, 0, yaw);
  }
  // Sloped porch roof
  bodyB.addQuad(
    toW(-w * 0.34, plinthH + 2.55, d * 0.5),
    toW(w * 0.34, plinthH + 2.55, d * 0.5),
    toW(w * 0.36, plinthH + 2.15, porchZ + 0.78),
    toW(-w * 0.36, plinthH + 2.15, porchZ + 0.78),
    VILLAGE_PAL.roofMid,
    VILLAGE_PAL.roofMid,
    VILLAGE_PAL.roofDark,
    VILLAGE_PAL.roofDark,
  );

  // 6. Recessed Timber Doorway + Mullioned Glowing Amber Windows + Flowerboxes
  bodyB.addBoxPrism(toW(0, plinthH, d * 0.5 + 0.04), 1.18, 2.02, 0.14, VILLAGE_PAL.timberDark, VILLAGE_PAL.timberMid, 0, 0, yaw);
  bodyB.addBoxPrism(toW(0, plinthH + 0.05, d * 0.5 + 0.09), 0.94, 1.85, 0.08, hexRgb(0x161c2e), hexRgb(0x24304a), 0, 0, yaw);

  for (const wx of [-w * 0.32, w * 0.32]) {
    const wy = plinthH + h * 0.36;
    // Outer frame + sill + flowerbox
    bodyB.addBoxPrism(toW(wx, wy - 0.12, d * 0.5 + 0.05), 0.92, 1.02, 0.14, VILLAGE_PAL.timberDark, VILLAGE_PAL.timberMid, 0, 0, yaw);
    bodyB.addBoxPrism(toW(wx, wy - 0.26, d * 0.5 + 0.18), 0.98, 0.22, 0.26, VILLAGE_PAL.timberDark, FE_PAL.mossDark, 0, 0, yaw);
    // Warm fading amber window glass + center mullion cross
    glowB.addBoxPrism(toW(wx, wy - 0.02, d * 0.5 + 0.1), 0.72, 0.82, 0.06, VILLAGE_PAL.amberDim, VILLAGE_PAL.amberWarm, 0, 0, yaw);
    bodyB.addBoxPrism(toW(wx, wy - 0.02, d * 0.5 + 0.14), 0.07, 0.82, 0.04, VILLAGE_PAL.timberDark, VILLAGE_PAL.timberDark, 0, 0, yaw);
    bodyB.addBoxPrism(toW(wx, wy + 0.36, d * 0.5 + 0.14), 0.72, 0.07, 0.04, VILLAGE_PAL.timberDark, VILLAGE_PAL.timberDark, 0, 0, yaw);
  }
  // Side windows too so alley views look rich & detailed!
  for (const sx of [-1, 1]) {
    const wy = plinthH + h * 0.38;
    bodyB.addBoxPrism(toW(sx * (w * 0.5 + 0.04), wy - 0.1, 0), 0.14, 0.95, 0.88, VILLAGE_PAL.timberDark, VILLAGE_PAL.timberMid, 0, 0, yaw);
    glowB.addBoxPrism(toW(sx * (w * 0.5 + 0.09), wy, 0), 0.06, 0.74, 0.68, VILLAGE_PAL.amberDim, VILLAGE_PAL.amberWarm, 0, 0, yaw);
  }

  // 7. Stacked Tapered Stone Chimney + Cap Stone
  const chimBase = toW(w * 0.28, roofBase + rh * 0.28, -d * 0.16);
  const chimTop = toW(w * 0.28, roofBase + rh + 0.85, -d * 0.16);
  bodyB.addTaperedPrism({ start: chimBase, end: chimTop, r0: 0.46, r1: 0.34, sides: 4, col0: VILLAGE_PAL.plinthDark, col1: VILLAGE_PAL.plinthLight, capTop: true });
  bodyB.addBoxPrism(chimTop.clone().add(new THREE.Vector3(0, 0.06, 0)), 0.76, 0.14, 0.76, VILLAGE_PAL.plinthLight, VILLAGE_PAL.roofFrost, 0, 0, yaw);

  // Small porch hanging lantern
  const porchLantern = toW(w * 0.27, plinthH + 1.85, porchZ + 0.42);
  glowB.addBoxPrism(porchLantern, 0.2, 0.26, 0.2, VILLAGE_PAL.amberDim, VILLAGE_PAL.amberWarm, 0, 0, yaw);

  return { chimneyTop: chimTop.clone().add(new THREE.Vector3(0, 0.25, 0)), porchLightPos: porchLantern };
}

/**
 * Roofed Nordic stone well with timber support posts, pitched roof, wooden windlass axle & rope bucket.
 */
export function addRoofedVillageWell(
  bodyB: OrigamiMeshBuilder,
  glowB: OrigamiMeshBuilder,
  x: number,
  y: number,
  z: number,
  yaw: number,
): void {
  const toW = makeLocalFrame(x, y, z, yaw);
  // Stepped circular masonry wall + beveled coping rim
  bodyB.addTaperedPrism({ start: toW(0, -0.1, 0), end: toW(0, 0.92, 0), r0: 1.18, r1: 1.06, sides: 8, col0: VILLAGE_PAL.plinthDark, col1: VILLAGE_PAL.plinthLight });
  bodyB.addTaperedPrism({ start: toW(0, 0.88, 0), end: toW(0, 1.06, 0), r0: 1.24, r1: 1.18, sides: 8, col0: VILLAGE_PAL.plinthLight, col1: VILLAGE_PAL.roofFrost, capTop: false });
  // Dark mysterious water sheen deep inside well
  glowB.addTaperedPrism({ start: toW(0, 0.48, 0), end: toW(0, 0.54, 0), r0: 0.82, r1: 0.82, sides: 8, col0: hexRgb(0x2890c8, 0.75), col1: FE_PAL.glowCyan, capTop: true });

  // Timber frame posts + windlass crossbar + hanging bucket
  for (const sx of [-0.92, 0.92]) {
    bodyB.addBoxPrism(toW(sx, 0.95, 0), 0.16, 1.85, 0.16, VILLAGE_PAL.timberDark, VILLAGE_PAL.timberMid, 0, 0, yaw);
  }
  bodyB.addTaperedPrism({ start: toW(-0.92, 1.85, 0), end: toW(0.92, 1.85, 0), r0: 0.08, r1: 0.08, sides: 5, col0: VILLAGE_PAL.timberMid, col1: VILLAGE_PAL.timberMid });
  bodyB.addTaperedPrism({ start: toW(0, 1.85, 0), end: toW(0, 1.12, 0), r0: 0.025, r1: 0.025, sides: 4, col0: VILLAGE_PAL.roofFrost, col1: VILLAGE_PAL.roofFrost });
  bodyB.addTaperedPrism({ start: toW(0, 0.95, 0), end: toW(0, 1.24, 0), r0: 0.18, r1: 0.22, sides: 6, col0: VILLAGE_PAL.timberDark, col1: VILLAGE_PAL.timberMid });

  // Pitched shingle roof
  const rY = 2.65;
  bodyB.addQuad(toW(-1.25, rY, 0.95), toW(1.25, rY, 0.95), toW(1.25, rY + 0.72, 0), toW(-1.25, rY + 0.72, 0), VILLAGE_PAL.roofDark, VILLAGE_PAL.roofDark, VILLAGE_PAL.roofFrost, VILLAGE_PAL.roofFrost);
  bodyB.addQuad(toW(1.25, rY, -0.95), toW(-1.25, rY, -0.95), toW(-1.25, rY + 0.72, 0), toW(1.25, rY + 0.72, 0), VILLAGE_PAL.roofDark, VILLAGE_PAL.roofDark, VILLAGE_PAL.roofFrost, VILLAGE_PAL.roofFrost);
}

/**
 * Multi-tiered octagonal dry plaza fountain with carved Ancient Fish Emblem relief.
 */
export function addDryFishFountain(
  bodyB: OrigamiMeshBuilder,
  glowB: OrigamiMeshBuilder,
  x: number,
  y: number,
  z: number,
): void {
  // Wide octagonal base step + main basin wall + inner carved stone emblem pedestal
  bodyB.addTaperedPrism({ start: new THREE.Vector3(x, y - 0.1, z), end: new THREE.Vector3(x, y + 0.24, z), r0: 3.15, r1: 2.95, sides: 8, col0: VILLAGE_PAL.plinthDark, col1: VILLAGE_PAL.plinthLight, capTop: true });
  bodyB.addTaperedPrism({ start: new THREE.Vector3(x, y + 0.22, z), end: new THREE.Vector3(x, y + 0.84, z), r0: 2.48, r1: 2.38, sides: 8, col0: VILLAGE_PAL.plinthDark, col1: VILLAGE_PAL.plinthLight });
  bodyB.addTaperedPrism({ start: new THREE.Vector3(x, y + 0.78, z), end: new THREE.Vector3(x, y + 0.92, z), r0: 2.64, r1: 2.52, sides: 8, col0: VILLAGE_PAL.plinthLight, col1: VILLAGE_PAL.roofFrost });
  // Dry stone floor & central weathered fish-fin spire
  bodyB.addTaperedPrism({ start: new THREE.Vector3(x, y + 0.24, z), end: new THREE.Vector3(x, y + 0.42, z), r0: 2.25, r1: 2.25, sides: 8, col0: VILLAGE_PAL.plinthDark, col1: VILLAGE_PAL.plinthDark, capTop: true });
  bodyB.addTaperedPrism({ start: new THREE.Vector3(x, y + 0.38, z), end: new THREE.Vector3(x, y + 1.68, z), r0: 0.62, r1: 0.24, sides: 6, col0: VILLAGE_PAL.plinthLight, col1: VILLAGE_PAL.roofFrost, capTop: true });

  // Subtle inlaid ancient fish emblem crystal at fountain center + glowing ring on dry floor
  addDiamondFacet(glowB, new THREE.Vector3(x, y + 1.98, z), 0.32, 0.48, hexRgb(0x52c8e8, 0.8), FE_PAL.glowPearl, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    glowB.addBoxPrism(new THREE.Vector3(x + Math.cos(a) * 1.38, y + 0.43, z + Math.sin(a) * 1.38), 0.42, 0.04, 0.14, hexRgb(0x4cb8e0, 0.65), FE_PAL.glowCyan, 0, 0, -a);
  }
}

/**
 * Fortified twin-tower north village gate with wrought-iron portcullis bars, criss-crossed chains & flanking walls.
 */
export function addLockedIronGate(
  bodyB: OrigamiMeshBuilder,
  glowB: OrigamiMeshBuilder,
  x: number,
  y: number,
  z: number,
): void {
  // Twin stepped stone gate towers with crenelations
  for (const sx of [-4.4, 4.4]) {
    bodyB.addBoxPrism(new THREE.Vector3(x + sx, y - 0.3, z), 2.5, 6.4, 2.3, VILLAGE_PAL.plinthDark, VILLAGE_PAL.plinthLight, 0, 0, 0);
    bodyB.addBoxPrism(new THREE.Vector3(x + sx, y + 6.0, z), 2.85, 0.65, 2.65, VILLAGE_PAL.plinthLight, VILLAGE_PAL.roofFrost, 0, 0, 0);
    // Battlement merlons
    for (const mx of [-0.95, 0, 0.95]) {
      bodyB.addBoxPrism(new THREE.Vector3(x + sx + mx, y + 6.62, z + 1.0), 0.52, 0.55, 0.42, VILLAGE_PAL.plinthLight, VILLAGE_PAL.roofFrost, 0, 0, 0);
    }
    // Iron gatehouse wall sconce
    glowB.addBoxPrism(new THREE.Vector3(x + sx * 0.72, y + 3.1, z + 1.2), 0.32, 0.42, 0.32, VILLAGE_PAL.amberDim, VILLAGE_PAL.amberWarm, 0, 0, 0);
  }
  // Carved overhead stone lintel beam + keystone crest
  bodyB.addBoxPrism(new THREE.Vector3(x, y + 5.15, z), 9.6, 1.35, 2.0, VILLAGE_PAL.plinthDark, VILLAGE_PAL.roofFrost, 0, 0, 0);
  bodyB.addBoxPrism(new THREE.Vector3(x, y + 5.85, z + 0.15), 1.45, 1.2, 2.2, VILLAGE_PAL.plinthLight, VILLAGE_PAL.roofFrost, 0, 0, 0);

  // Heavy wrought-iron portcullis vertical bars & horizontal crossbars
  for (let i = -5; i <= 5; i++) {
    bodyB.addTaperedPrism({
      start: new THREE.Vector3(x + i * 0.6, y - 0.1, z),
      end: new THREE.Vector3(x + i * 0.6, y + 5.2, z),
      r0: 0.08,
      r1: 0.08,
      sides: 4,
      col0: VILLAGE_PAL.ironDark,
      col1: VILLAGE_PAL.ironEdge,
    });
  }
  for (const hy of [1.1, 2.5, 3.9]) {
    bodyB.addBoxPrism(new THREE.Vector3(x, y + hy, z), 6.6, 0.18, 0.18, VILLAGE_PAL.ironDark, VILLAGE_PAL.ironEdge, 0, 0, 0);
  }
  // Heavy diagonal locking chains + giant rusted padlock at center
  bodyB.addTaperedPrism({ start: new THREE.Vector3(x - 3.1, y + 3.8, z + 0.22), end: new THREE.Vector3(x + 3.1, y + 1.4, z + 0.22), r0: 0.11, r1: 0.11, sides: 5, col0: VILLAGE_PAL.ironEdge, col1: VILLAGE_PAL.ironDark });
  bodyB.addTaperedPrism({ start: new THREE.Vector3(x + 3.1, y + 3.8, z + 0.22), end: new THREE.Vector3(x - 3.1, y + 1.4, z + 0.22), r0: 0.11, r1: 0.11, sides: 5, col0: VILLAGE_PAL.ironEdge, col1: VILLAGE_PAL.ironDark });
  bodyB.addBoxPrism(new THREE.Vector3(x, y + 2.35, z + 0.28), 0.68, 0.78, 0.28, VILLAGE_PAL.ironDark, hexRgb(0x524139), 0, 0, 0);

  // Flanking weathered stone perimeter walls with buttresses
  bodyB.addBoxPrism(new THREE.Vector3(x - 12.6, y - 0.3, z), 14.5, 3.3, 1.15, VILLAGE_PAL.plinthDark, VILLAGE_PAL.plinthLight, 0, 0, 0);
  bodyB.addBoxPrism(new THREE.Vector3(x + 7.6, y - 0.3, z), 4.6, 3.3, 1.15, VILLAGE_PAL.plinthDark, VILLAGE_PAL.plinthLight, 0, 0, 0);
  for (const bx of [-16, -11.5, -7.8, 7.6]) {
    bodyB.addBoxPrism(new THREE.Vector3(x + bx, y - 0.3, z + 0.4), 0.72, 3.45, 0.9, VILLAGE_PAL.plinthDark, VILLAGE_PAL.roofFrost, 0, 0, 0);
  }
}

/**
 * Overhanging iron-arm timber village street lantern.
 */
export function addVillageStreetLantern(
  bodyB: OrigamiMeshBuilder,
  glowB: OrigamiMeshBuilder,
  x: number,
  y: number,
  z: number,
  yaw: number,
): THREE.Vector3 {
  const toW = makeLocalFrame(x, y, z, yaw);
  bodyB.addBoxPrism(toW(0, -0.05, 0), 0.42, 0.45, 0.42, VILLAGE_PAL.plinthDark, VILLAGE_PAL.plinthLight, 0, 0, yaw);
  bodyB.addTaperedPrism({ start: toW(0, 0.35, 0), end: toW(0, 3.15, 0), r0: 0.12, r1: 0.08, sides: 5, col0: VILLAGE_PAL.timberDark, col1: VILLAGE_PAL.timberMid });
  // Curved overhang bracket arm
  bodyB.addTaperedPrism({ start: toW(0, 2.85, 0), end: toW(0, 3.18, 0.75), r0: 0.06, r1: 0.045, sides: 4, col0: VILLAGE_PAL.ironDark, col1: VILLAGE_PAL.ironEdge });
  // Lantern cap + warm glass lantern box
  const bulbPos = toW(0, 2.74, 0.72);
  bodyB.addOrigamiCrownTier({
    center: toW(0, 2.98, 0.72),
    radius: 0.24,
    height: 0.18,
    points: 4,
    notch: 0.85,
    droop: 0.04,
    colApex: VILLAGE_PAL.ironEdge,
    colOuter: VILLAGE_PAL.ironDark,
    colNotch: VILLAGE_PAL.ironDark,
    colInner: VILLAGE_PAL.ironDark,
  });
  glowB.addBoxPrism(bulbPos.clone().add(new THREE.Vector3(0, -0.14, 0)), 0.24, 0.34, 0.24, VILLAGE_PAL.amberDim, VILLAGE_PAL.amberWarm, 0, 0, yaw);
  return bulbPos;
}

/**
 * Low-poly rustic wooden handcart, oak barrels, and split-rail timber fence helpers for village life.
 */
export function addWoodenCart(bodyB: OrigamiMeshBuilder, x: number, y: number, z: number, yaw: number): void {
  const toW = makeLocalFrame(x, y, z, yaw);
  bodyB.addBoxPrism(toW(0, 0.45, 0), 1.35, 0.52, 2.05, VILLAGE_PAL.timberDark, VILLAGE_PAL.timberMid, 0, 0, yaw);
  // Two wheels
  for (const sx of [-0.76, 0.76]) {
    bodyB.addBoxPrism(toW(sx, 0.02, 0), 0.14, 0.86, 0.86, VILLAGE_PAL.timberDark, VILLAGE_PAL.ironEdge, 0, 0, yaw);
  }
  // Pull handles & crates inside cart
  for (const sx of [-0.42, 0.42]) {
    bodyB.addTaperedPrism({ start: toW(sx, 0.65, 1.0), end: toW(sx, 0.32, 2.05), r0: 0.06, r1: 0.05, sides: 4, col0: VILLAGE_PAL.timberMid, col1: VILLAGE_PAL.timberDark });
  }
  bodyB.addBoxPrism(toW(-0.22, 0.92, -0.25), 0.65, 0.56, 0.65, VILLAGE_PAL.plinthLight, VILLAGE_PAL.timberMid, 0, 0, yaw + 0.18);
  bodyB.addBoxPrism(toW(0.28, 0.92, 0.28), 0.54, 0.48, 0.54, VILLAGE_PAL.timberDark, VILLAGE_PAL.roofFrost, 0, 0, yaw - 0.22);
}

export function addBarrelCluster(bodyB: OrigamiMeshBuilder, x: number, y: number, z: number, count: number, rng: () => number): void {
  for (let i = 0; i < count; i++) {
    const a = (i / Math.max(1, count)) * Math.PI * 2 + 0.3;
    const r = count === 1 ? 0 : 0.44;
    const bx = x + Math.cos(a) * r;
    const bz = z + Math.sin(a) * r;
    const h = 0.78 + rng() * 0.16;
    bodyB.addTaperedPrism({ start: new THREE.Vector3(bx, y, bz), end: new THREE.Vector3(bx, y + h, bz), r0: 0.3, r1: 0.27, sides: 7, col0: VILLAGE_PAL.timberDark, col1: VILLAGE_PAL.timberMid, capTop: true });
    // Iron hoop band
    bodyB.addTaperedPrism({ start: new THREE.Vector3(bx, y + h * 0.25, bz), end: new THREE.Vector3(bx, y + h * 0.33, bz), r0: 0.32, r1: 0.32, sides: 7, col0: VILLAGE_PAL.ironDark, col1: VILLAGE_PAL.ironEdge });
  }
}

export function addTimberFence(
  bodyB: OrigamiMeshBuilder,
  start: THREE.Vector3,
  end: THREE.Vector3,
  posts: number,
): void {
  for (let i = 0; i < posts; i++) {
    const t = posts === 1 ? 0 : i / (posts - 1);
    const p = start.clone().lerp(end, t);
    bodyB.addBoxPrism(p.clone().add(new THREE.Vector3(0, -0.05, 0)), 0.14, 1.05, 0.14, VILLAGE_PAL.timberDark, VILLAGE_PAL.timberMid, 0, 0, 0);
  }
  for (const ry of [0.36, 0.78]) {
    bodyB.addTaperedPrism({
      start: start.clone().add(new THREE.Vector3(0, ry, 0)),
      end: end.clone().add(new THREE.Vector3(0, ry, 0)),
      r0: 0.055,
      r1: 0.055,
      sides: 4,
      col0: VILLAGE_PAL.timberMid,
      col1: VILLAGE_PAL.timberDark,
    });
  }
}

/**
 * Multi-layered bowed hooded origami villager silhouette (cloak folds, shawl, bowed hood, walking staff).
 */
export function buildSculptedVillagerMesh(
  mats: { origamiDoubleMat: THREE.ShaderMaterial; glowMat: THREE.ShaderMaterial },
  hasStaff: boolean,
): THREE.Group {
  const vg = new THREE.Group();
  const b = new OrigamiMeshBuilder();

  // Lower flared folded cloak skirt
  b.addTaperedPrism({ start: new THREE.Vector3(0, 0, 0), end: new THREE.Vector3(0, 0.96, 0.04), r0: 0.46, r1: 0.32, sides: 6, col0: VILLAGE_PAL.cloakDark, col1: VILLAGE_PAL.cloakMid, twist: 0.12 });
  // Upper shoulder mantle / shawl
  b.addTaperedPrism({ start: new THREE.Vector3(0, 0.92, 0.04), end: new THREE.Vector3(0, 1.44, 0.12), r0: 0.38, r1: 0.22, sides: 6, col0: VILLAGE_PAL.cloakMid, col1: VILLAGE_PAL.cloakLight });
  // Bowed origami hood & pale face diamond
  b.addOrigamiCrownTier({
    center: new THREE.Vector3(0, 1.56, 0.18),
    radius: 0.28,
    height: 0.32,
    points: 5,
    notch: 0.8,
    droop: 0.14,
    colApex: VILLAGE_PAL.cloakLight,
    colOuter: VILLAGE_PAL.cloakMid,
    colNotch: VILLAGE_PAL.cloakDark,
    colInner: VILLAGE_PAL.cloakDark,
  });
  addDiamondFacet(b, new THREE.Vector3(0, 1.5, 0.26), 0.12, 0.15, hexRgb(0x5d6e8f), hexRgb(0x8899ba), 0);

  if (hasStaff) {
    b.addTaperedPrism({ start: new THREE.Vector3(0.34, 0, 0.16), end: new THREE.Vector3(0.28, 1.72, 0.22), r0: 0.04, r1: 0.032, sides: 4, col0: VILLAGE_PAL.timberDark, col1: VILLAGE_PAL.timberMid });
  }

  const mesh = new THREE.Mesh(b.buildGeometry(), mats.origamiDoubleMat);
  mesh.castShadow = true;
  vg.add(mesh);
  return vg;
}

/**
 * Sculpted mossy ancient carved stepping stone with recessed luminous fish-rune ring (Prologue Mirror Lake).
 */
export function buildSculptedSteppingStoneMesh(
  mats: { origamiDoubleMat: THREE.ShaderMaterial; glowStrongMat: THREE.ShaderMaterial },
  seedIdx: number,
): THREE.Group {
  const stoneG = new THREE.Group();
  const bodyB = new OrigamiMeshBuilder();
  const runeB = new OrigamiMeshBuilder();
  const yaw = seedIdx * 0.55;

  // Beveled octagonal carved slate pedestal + mossy upper cap
  bodyB.addTaperedPrism({ start: new THREE.Vector3(0, -0.1, 0), end: new THREE.Vector3(0, 0.34, 0), r0: 1.18, r1: 1.04, sides: 7, col0: hexRgb(0x0d1736), col1: hexRgb(0x264878), twist: 0.12 });
  bodyB.addTaperedPrism({ start: new THREE.Vector3(0, 0.32, 0), end: new THREE.Vector3(0, 0.44, 0), r0: 1.08, r1: 0.92, sides: 7, col0: hexRgb(0x224c75), col1: hexRgb(0x3a7ca8), capTop: true });

  // Glowing carved rune ring + central fish-eye glyph on top face
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + yaw;
    runeB.addBoxPrism(new THREE.Vector3(Math.cos(a) * 0.62, 0.44, Math.sin(a) * 0.62), 0.34, 0.035, 0.09, FE_PAL.glowCyan, FE_PAL.glowPearl, 0, 0, -a);
  }
  addDiamondFacet(runeB, new THREE.Vector3(0, 0.48, 0), 0.2, 0.05, FE_PAL.glowCyan, FE_PAL.glowGold, 0);

  const bodyMesh = new THREE.Mesh(bodyB.buildGeometry(), mats.origamiDoubleMat);
  bodyMesh.castShadow = true;
  stoneG.add(bodyMesh, new THREE.Mesh(runeB.buildGeometry(), mats.glowStrongMat));
  return stoneG;
}

/**
 * Ethereal luminous origami spirit figure of "You" beneath the Prologue Silver Spirit Tree.
 */
export function buildSpiritGirlSilhouette(mats: { glowStrongMat: THREE.ShaderMaterial; glowAdditiveMat: THREE.ShaderMaterial }): THREE.Group {
  const g = new THREE.Group();
  const coreB = new OrigamiMeshBuilder();
  const auraB = new OrigamiMeshBuilder();

  const pearl: RgbTriple = hexRgb(0xffffff, 1.35);
  const cyan: RgbTriple = hexRgb(0x7af6ff, 1.15);
  const gold: RgbTriple = hexRgb(0xffe9a8, 1.15);

  // Flowing origami gown & luminous upper silhouette
  coreB.addTaperedPrism({ start: new THREE.Vector3(0, 0.15, 0), end: new THREE.Vector3(0, 1.18, 0), r0: 0.56, r1: 0.18, sides: 6, col0: cyan, col1: pearl, sway0: 0.04, sway1: 0.08, twist: 0.25 });
  coreB.addTaperedPrism({ start: new THREE.Vector3(0, 1.15, 0), end: new THREE.Vector3(0, 1.56, 0), r0: 0.22, r1: 0.13, sides: 6, col0: pearl, col1: gold, sway1: 0.06 });
  addDiamondFacet(coreB, new THREE.Vector3(0, 1.78, 0), 0.17, 0.21, pearl, gold, 0.05);

  // Flowing translucent spirit scarf ribbons trailing softly in the breeze
  for (const side of [-1, 1]) {
    auraB.addBlade(new THREE.Vector3(side * 0.18, 1.48, -0.05), side * 0.45 + Math.PI, 1.35, 0.24, -0.55, pearl, cyan, 0.28);
  }
  // Subtle halo ring behind her head
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    auraB.addBoxPrism(new THREE.Vector3(Math.cos(a) * 0.42, 1.78 + Math.sin(a) * 0.42, -0.12), 0.09, 0.09, 0.04, gold, pearl, 0.08, 0.08, a);
  }

  g.add(new THREE.Mesh(coreB.buildGeometry(), mats.glowStrongMat), new THREE.Mesh(auraB.buildGeometry(), mats.glowAdditiveMat));
  return g;
}
