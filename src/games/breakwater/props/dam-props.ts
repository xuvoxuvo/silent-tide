/**
 * 12 sculpted hydraulic & marine industrial props built via engine/procedural/prop-sculpt (Kn + lathe + vertex grime).
 * 断潮 09 雕刻级海工/水电工业道具库（12 类含污渍烘焙、车床曲面与钢印标牌）。
 */

import * as THREE from 'three';
import { bevelBox } from '../../../engine/core/geometry.js';
import type { GameContext, PropsModule, PropSizeSpec, ShowcaseResult } from '../../../engine/core/types.js';
import { Kn as SculptBuilder, us as latheProfile } from '../../../engine/procedural/prop-sculpt.js';

export const DAM_PROP_SIZES: Record<string, PropSizeSpec> = {
  gas_canister: [0.64, 1.38, 0.64, 'plastic_red', 'metal'],
  arc_box: [1.1, 1.55, 0.72, 'plastic_blue', 'metal'],
  flood_valve: [1.0, 1.45, 1.0, 'paint_yellow', 'metal'],
  blast_door: [5.4, 3.8, 0.85, 'steel_dark', 'metal'],
  turbine_unit: [2.6, 2.4, 4.4, 'steel_dark', 'metal'],
  dual_console: [2.4, 1.35, 1.15, 'steel_dark', 'metal'],
  floodlight_tower: [0.9, 9.5, 0.9, 'steel_dark', 'metal'],
  seawall_barrier: [3.8, 1.45, 0.75, 'concrete_dirty', 'concrete'],
  rescue_boat: [3.2, 2.4, 7.6, 'hull_paint', 'metal'],
  cable_spool: [1.2, 1.32, 1.2, 'wood_pallet', 'wood'],
  pipe_bridge: [14.0, 5.4, 1.2, 'steel_dark', 'metal'],
  warning_beacon: [0.42, 0.56, 0.42, 'steel_dark', 'metal'],
};

export function createDamProps(ctx: GameContext): PropsModule {
  const matAmber = ctx.mats.emissive(0xffb454, 10);
  const matCyan = ctx.mats.emissive(0x22d3ee, 9);
  const matRed = ctx.mats.emissive(0xff453a, 10);
  const matGreen = ctx.mats.emissive(0x34d399, 10);
  const matBrass = ctx.mats.get('brass', { vertexColors: true, triplanar: true });

  let seedCounter = 1;

  function build(name: string): THREE.Group {
    const sb = new SculptBuilder(ctx, name, seedCounter++);

    if (name === 'gas_canister') {
      sb.add('steel_dark', new THREE.CylinderGeometry(0.28, 0.3, 0.12, 12), { p: [0, 0.06, 0] });
      sb.add(
        'plastic_red',
        latheProfile(
          [
            [0.01, 0],
            [0.24, 0],
            [0.24, 0.86],
            [0.18, 1.02],
            [0.08, 1.1],
            [0.01, 1.1],
          ],
          14,
        ),
        { p: [0, 0.12, 0] },
      );
      sb.add(matBrass, new THREE.CylinderGeometry(0.06, 0.07, 0.14, 10), { p: [0, 1.24, 0] });
      sb.add('steel_galv', new THREE.TorusGeometry(0.11, 0.02, 8, 14), { p: [0, 1.32, 0], r: [Math.PI / 2, 0, 0] });
      for (const sx of [-0.25, 0.25]) {
        sb.add('steel_dark', bevelBox(0.05, 1.28, 0.05, 0.01), { p: [sx, 0.68, 0] });
      }
      sb.add('paint_yellow', new THREE.TorusGeometry(0.245, 0.018, 6, 16), { p: [0, 0.72, 0], r: [Math.PI / 2, 0, 0] });
      sb.label('C2H2', { color: '#ffb347', bg: '#7f1d1d', font: 'stencil' }, 0.34, 0.14, { p: [0, 0.56, 0.245] });
    } else if (name === 'arc_box') {
      sb.add('steel_dark', bevelBox(1.06, 0.2, 0.72, 0.02), { p: [0, 0.1, 0] });
      sb.add('plastic_blue', bevelBox(0.96, 1.16, 0.62, 0.03), { p: [0, 0.78, 0] });
      sb.add('steel_dark', bevelBox(1.04, 0.16, 0.68, 0.02), { p: [0, 1.42, 0] });
      for (const sx of [-0.26, 0.26]) {
        sb.add(matCyan, new THREE.CylinderGeometry(0.08, 0.08, 0.32, 10), { p: [sx, 1.62, 0] }, 1, {
          raw: true,
          cast: false,
        });
        sb.add('steel_galv', new THREE.TorusGeometry(0.1, 0.02, 6, 12), { p: [sx, 1.56, 0], r: [Math.PI / 2, 0, 0] });
      }
      sb.add(matCyan, bevelBox(0.62, 0.24, 0.04, 0.01), { p: [0, 0.96, 0.32] }, 1, { raw: true, cast: false });
      sb.label('HV-09', { color: '#38bdf8', bg: '#0f172a', font: 'stencil' }, 0.54, 0.18, { p: [0, 0.62, 0.32] });
    } else if (name === 'flood_valve') {
      sb.add('steel_dark', bevelBox(0.92, 0.22, 0.92, 0.03), { p: [0, 0.11, 0] });
      sb.add('paint_yellow', new THREE.CylinderGeometry(0.24, 0.32, 0.85, 10), { p: [0, 0.64, 0] });
      sb.add('steel_galv', new THREE.CylinderGeometry(0.07, 0.07, 0.42, 10), { p: [0, 1.12, 0] });
      sb.add('plastic_red', new THREE.TorusGeometry(0.32, 0.04, 8, 18), { p: [0, 1.32, 0], r: [Math.PI / 2, 0, 0] });
      sb.add('steel_galv', bevelBox(0.62, 0.035, 0.04, 0.01), { p: [0, 1.32, 0] });
      sb.add('steel_galv', bevelBox(0.04, 0.035, 0.62, 0.01), { p: [0, 1.32, 0] });
      sb.add(matAmber, new THREE.SphereGeometry(0.08, 8, 8), { p: [0.28, 1.04, 0.24] }, 1, { raw: true, cast: false });
      sb.label('VALVE-01', { color: '#ffb347', bg: '#181a1d', font: 'stencil' }, 0.52, 0.16, { p: [0, 0.72, 0.29] });
    } else if (name === 'blast_door') {
      for (const sx of [-2.35, 2.35]) {
        sb.add('steel_dark', bevelBox(0.68, 3.6, 0.82, 0.03), { p: [sx, 1.8, 0] });
        sb.add('paint_yellow', bevelBox(0.72, 0.24, 0.86, 0.02), { p: [sx, 1.2, 0] });
      }
      sb.add('steel_dark', bevelBox(5.38, 0.64, 0.86, 0.03), { p: [0, 3.48, 0] });
      sb.add('paint_yellow', bevelBox(4.2, 0.14, 0.88, 0.02), { p: [0, 3.22, 0] });
      sb.add(matAmber, bevelBox(0.36, 0.18, 0.14, 0.01), { p: [0, 3.48, 0.45] }, 1, { raw: true, cast: false });
    } else if (name === 'turbine_unit') {
      sb.add('concrete_dirty', bevelBox(2.5, 0.42, 4.3, 0.04), { p: [0, 0.21, 0] });
      sb.add(
        'steel_dark',
        latheProfile(
          [
            [0.02, -1.9],
            [0.86, -1.9],
            [0.98, -1.5],
            [0.98, 1.5],
            [0.86, 1.9],
            [0.02, 1.9],
          ],
          16,
        ),
        { p: [0, 1.38, 0], r: [Math.PI / 2, 0, 0] },
      );
      for (const zOff of [-1.2, -0.4, 0.4, 1.2]) {
        sb.add('paint_yellow', new THREE.TorusGeometry(1.02, 0.06, 8, 20), { p: [0, 1.38, zOff] });
      }
      sb.add(matBrass, new THREE.CylinderGeometry(0.18, 0.18, 0.85, 10), { p: [1.02, 1.38, 0], r: [0, 0, Math.PI / 2] });
      sb.add(matAmber, bevelBox(0.08, 0.22, 1.6, 0.01), { p: [0.98, 1.55, 0] }, 1, { raw: true, cast: false });
    } else if (name === 'dual_console') {
      sb.add('steel_dark', bevelBox(2.36, 0.92, 1.05, 0.03), { p: [0, 0.46, 0] });
      sb.add('steel_galv', bevelBox(2.42, 0.1, 1.12, 0.02), { p: [0, 0.95, 0] });
      // Left SEAL terminal (cyan), Right FLOOD terminal (red), center Blackbox recorder
      sb.add('steel_dark', bevelBox(0.76, 0.56, 0.14, 0.02), { p: [-0.68, 1.24, -0.18], r: [-0.3, 0.16, 0] });
      sb.add(matCyan, bevelBox(0.64, 0.42, 0.04, 0.01), { p: [-0.67, 1.24, -0.11], r: [-0.3, 0.16, 0] }, 1, {
        raw: true,
        cast: false,
      });
      sb.add('steel_dark', bevelBox(0.76, 0.56, 0.14, 0.02), { p: [0.68, 1.24, -0.18], r: [-0.3, -0.16, 0] });
      sb.add(matRed, bevelBox(0.64, 0.42, 0.04, 0.01), { p: [0.67, 1.24, -0.11], r: [-0.3, -0.16, 0] }, 1, {
        raw: true,
        cast: false,
      });
      sb.add('paint_orange', bevelBox(0.42, 0.28, 0.36, 0.02), { p: [0, 1.12, -0.12] });
      sb.add(matAmber, new THREE.SphereGeometry(0.06, 8, 8), { p: [0, 1.3, -0.12] }, 1, { raw: true, cast: false });
    } else if (name === 'floodlight_tower') {
      sb.add('concrete_dirty', new THREE.CylinderGeometry(0.52, 0.62, 0.45, 8), { p: [0, 0.225, 0] });
      for (const [sx, sz] of [
        [-0.16, -0.16],
        [0.16, -0.16],
        [-0.16, 0.16],
        [0.16, 0.16],
      ]) {
        sb.add('steel_dark', bevelBox(0.08, 9.1, 0.08, 0.01), { p: [sx, 4.8, sz] });
      }
      for (let y = 1.6; y < 8.8; y += 1.7) {
        sb.add('steel_galv', bevelBox(0.46, 0.07, 0.46, 0.01), { p: [0, y, 0] });
      }
      sb.add('paint_yellow', bevelBox(1.25, 0.28, 0.55, 0.02), { p: [0, 9.38, 0.22] });
      sb.add(matAmber, bevelBox(1.08, 0.2, 0.1, 0.01), { p: [0, 9.25, 0.49] }, 1, { raw: true, cast: false });
    } else if (name === 'seawall_barrier') {
      sb.add('concrete_dirty', bevelBox(3.8, 1.12, 0.68, 0.04), { p: [0, 0.56, 0] });
      sb.add('steel_dark', bevelBox(3.82, 0.08, 0.72, 0.01), { p: [0, 1.15, 0] });
      for (const sx of [-1.5, 0, 1.5]) {
        sb.add('steel_galv', new THREE.CylinderGeometry(0.04, 0.04, 0.34, 8), { p: [sx, 1.32, 0] });
      }
      sb.add('paint_yellow', bevelBox(3.7, 0.06, 0.06, 0.01), { p: [0, 1.46, 0] });
    } else if (name === 'rescue_boat') {
      sb.add('hull_paint', bevelBox(2.7, 1.15, 7.2, 0.12), { p: [0, 0.58, 0] });
      sb.add('paint_orange', bevelBox(3.05, 0.42, 6.8, 0.08), { p: [0, 1.05, 0] });
      sb.add('armor_white', bevelBox(1.9, 1.1, 2.5, 0.06), { p: [0, 1.72, -0.8] });
      sb.add(matAmber, bevelBox(1.5, 0.34, 0.12, 0.01), { p: [0, 1.85, 0.48] }, 1, { raw: true, cast: false });
      sb.add('steel_galv', new THREE.CylinderGeometry(0.07, 0.09, 1.2, 8), { p: [0, 2.75, -1.2] });
      sb.add(matGreen, new THREE.SphereGeometry(0.22, 10, 8), { p: [0, 3.35, -1.2] }, 1, { raw: true, cast: false });
    } else if (name === 'cable_spool') {
      sb.add('wood_pallet', new THREE.CylinderGeometry(0.58, 0.58, 0.12, 14), { p: [0, 0.6, -0.44], r: [Math.PI / 2, 0, 0] });
      sb.add('wood_pallet', new THREE.CylinderGeometry(0.58, 0.58, 0.12, 14), { p: [0, 0.6, 0.44], r: [Math.PI / 2, 0, 0] });
      sb.add('anodized_black', new THREE.CylinderGeometry(0.42, 0.42, 0.76, 14), { p: [0, 0.6, 0], r: [Math.PI / 2, 0, 0] });
      sb.add('steel_dark', bevelBox(1.18, 0.16, 1.1, 0.02), { p: [0, 0.08, 0] });
    } else if (name === 'pipe_bridge') {
      for (const sx of [-6.7, 6.7]) {
        sb.add('steel_dark', bevelBox(0.48, 5.2, 0.62, 0.02), { p: [sx, 2.6, 0] });
      }
      sb.add('steel_dark', bevelBox(14.0, 0.54, 0.72, 0.03), { p: [0, 5.15, 0] });
      sb.add('paint_yellow', new THREE.CylinderGeometry(0.22, 0.22, 13.6, 10), { p: [0, 4.65, 0.2], r: [0, 0, Math.PI / 2] });
      sb.add('steel_galv', new THREE.CylinderGeometry(0.18, 0.18, 13.6, 10), { p: [0, 4.65, -0.2], r: [0, 0, Math.PI / 2] });
      sb.add(matAmber, new THREE.SphereGeometry(0.14, 8, 8), { p: [0, 4.9, 0.45] }, 1, { raw: true, cast: false });
    } else {
      sb.add('steel_dark', bevelBox(0.36, 0.18, 0.36, 0.02), { p: [0, 0.09, 0] });
      sb.add(matAmber, new THREE.CylinderGeometry(0.12, 0.14, 0.28, 10), { p: [0, 0.32, 0] }, 1, {
        raw: true,
        cast: false,
      });
      sb.add('steel_galv', bevelBox(0.32, 0.06, 0.32, 0.01), { p: [0, 0.48, 0] });
    }

    const spec = DAM_PROP_SIZES[name] || [1, 1, 1, 'paint_grey', 'metal'];
    return sb.finish({
      size: [spec[0], spec[1], spec[2]],
      grime: 0.88,
      surface: spec[4] || 'metal',
    });
  }

  return {
    names: () => Object.keys(DAM_PROP_SIZES),
    has: (name) => !!DAM_PROP_SIZES[name],
    sizeOf: (name) => DAM_PROP_SIZES[name] || null,
    build,
  };
}

export function showcaseDamProps(ctx: GameContext): ShowcaseResult {
  const names = ctx.props.names();
  for (let i = 0; i < names.length; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const obj = ctx.props.build(names[i]);
    obj.position.set((col - 1.5) * 6.5, 0, (row - 1) * 7.5);
    ctx.scene.add(obj);
  }
  return { cam: [0, 6.2, 22], target: [0, 1.6, 0] };
}
