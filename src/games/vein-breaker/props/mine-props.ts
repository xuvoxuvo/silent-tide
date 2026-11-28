/**
 * Sculpted industrial mining props built via engine/procedural/prop-sculpt (Kn + lathe + vertex grime).
 * Vein Breaker 雕刻级矿山工业道具：补给终端（散热格栅/标牌/显示屏）、共振信标三脚架、桁架灯塔、工字钢矿洞拱架与加强矿箱。
 */

import * as THREE from 'three';
import { bevelBox } from '../../../engine/core/geometry.js';
import type { GameContext, PropsModule, PropSizeSpec, ShowcaseResult } from '../../../engine/core/types.js';
import { Kn as SculptBuilder, us as latheProfile } from '../../../engine/procedural/prop-sculpt.js';

export const MINE_PROP_SIZES: Record<string, PropSizeSpec> = {
  light_mast: [0.8, 10, 0.8, 'steel_dark', 'metal'],
  supply_pod: [1.4, 2.25, 1.4, 'paint_yellow', 'metal'],
  drill_beacon: [1.9, 3.7, 1.9, 'paint_orange', 'metal'],
  mine_arch: [8.4, 6.4, 0.9, 'steel_dark', 'metal'],
  ore_crate: [1.2, 1.1, 1.0, 'paint_grey', 'metal'],
};

export function createMineProps(ctx: GameContext): PropsModule {
  const matAmberGlow = ctx.mats.emissive(0xffb347, 10);
  const matCyanGlow = ctx.mats.emissive(0x22d3ee, 8.5);
  const matBrass = ctx.mats.get('brass', { vertexColors: true, triplanar: true });

  let seedCounter = 1;

  function build(name: string): THREE.Group {
    const sb = new SculptBuilder(ctx, name, seedCounter++);

    if (name === 'supply_pod') {
      // Stepped armored plinth + corner bumper stanchions + angled screen + louvers
      sb.add('steel_dark', bevelBox(1.42, 0.22, 1.42, 0.03), { p: [0, 0.11, 0] });
      sb.add('paint_yellow', bevelBox(1.06, 1.65, 1.02, 0.04), { p: [0, 1.04, 0] });
      sb.add('steel_dark', bevelBox(1.24, 0.24, 1.18, 0.03), { p: [0, 1.98, 0] });
      sb.add('steel_galv', bevelBox(0.84, 0.56, 0.08, 0.02), { p: [0, 1.32, 0.52] });
      sb.add(matCyanGlow, bevelBox(0.72, 0.44, 0.04, 0.01), { p: [0, 1.32, 0.55] }, 1, { raw: true, cast: false });
      for (let i = 0; i < 4; i++) {
        sb.add('anodized_black', bevelBox(0.68, 0.06, 0.1, 0.01), { p: [0, 0.42 + i * 0.14, 0.5] });
      }
      sb.add(
        matBrass,
        latheProfile(
          [
            [0.01, 0],
            [0.14, 0],
            [0.14, 0.18],
            [0.09, 0.28],
            [0.01, 0.28],
          ],
          12,
        ),
        { p: [0.35, 2.1, -0.25] },
      );
      sb.add(matAmberGlow, new THREE.SphereGeometry(0.11, 10, 8), { p: [-0.36, 2.18, 0.36] }, 1, {
        raw: true,
        cast: false,
      });
      sb.label('SUPPLY-01', { color: '#ffb347', bg: '#181a1d', font: 'stencil' }, 0.78, 0.2, {
        p: [0, 1.72, 0.52],
      });
    } else if (name === 'drill_beacon') {
      // Heavy triangular stabilizer pad + 3 angled tripod legs + copper coils + core
      sb.add('steel_dark', new THREE.CylinderGeometry(1.08, 1.22, 0.24, 6), { p: [0, 0.12, 0] });
      sb.add(
        'paint_orange',
        latheProfile(
          [
            [0.02, 0],
            [0.44, 0],
            [0.36, 1.2],
            [0.42, 2.1],
            [0.28, 2.65],
            [0.02, 2.75],
          ],
          12,
        ),
        { p: [0, 0.24, 0] },
      );
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        sb.add('steel_dark', bevelBox(0.22, 2.95, 0.24, 0.02), {
          p: [Math.cos(a) * 0.68, 1.48, Math.sin(a) * 0.68],
          r: [Math.sin(a) * 0.16, -a, -Math.cos(a) * 0.16],
        });
      }
      sb.add(matBrass, new THREE.TorusGeometry(0.46, 0.06, 8, 18), { p: [0, 1.55, 0], r: [Math.PI / 2, 0, 0] });
      sb.add(matBrass, new THREE.TorusGeometry(0.42, 0.055, 8, 18), { p: [0, 2.15, 0], r: [Math.PI / 2, 0, 0] });
      sb.add(matAmberGlow, new THREE.OctahedronGeometry(0.42, 0), { p: [0, 3.15, 0] }, 1, {
        raw: true,
        cast: false,
      });
    } else if (name === 'light_mast') {
      sb.add('concrete_dirty', new THREE.CylinderGeometry(0.46, 0.56, 0.42, 8), { p: [0, 0.21, 0] });
      for (const [sx, sz] of [
        [-0.14, -0.14],
        [0.14, -0.14],
        [-0.14, 0.14],
        [0.14, 0.14],
      ]) {
        sb.add('steel_dark', bevelBox(0.08, 9.5, 0.08, 0.01), { p: [sx, 5.0, sz] });
      }
      for (let y = 1.4; y < 9.2; y += 1.6) {
        sb.add('steel_galv', bevelBox(0.42, 0.08, 0.42, 0.01), { p: [0, y, 0] });
      }
      sb.add('paint_yellow', bevelBox(1.1, 0.26, 0.56, 0.02), { p: [0, 9.85, 0.2] });
      sb.add(matAmberGlow, bevelBox(0.92, 0.18, 0.1, 0.01), { p: [0, 9.72, 0.48] }, 1, {
        raw: true,
        cast: false,
      });
    } else if (name === 'mine_arch') {
      // Heavy I-beam steel cavern arch with diagonal knee gussets & caged amber lantern
      for (const sx of [-3.75, 3.75]) {
        sb.add('steel_dark', bevelBox(0.55, 5.9, 0.68, 0.025), { p: [sx, 2.95, 0] });
        sb.add('steel_galv', bevelBox(0.75, 0.22, 0.84, 0.02), { p: [sx, 0.11, 0] });
        sb.add('steel_dark', bevelBox(0.32, 1.9, 0.45, 0.02), {
          p: [sx - Math.sign(sx) * 0.72, 5.15, 0],
          r: [0, 0, Math.sign(sx) * 0.75],
        });
      }
      sb.add('steel_dark', bevelBox(8.3, 0.62, 0.76, 0.03), { p: [0, 6.08, 0] });
      sb.add('paint_yellow', bevelBox(1.8, 0.14, 0.82, 0.02), { p: [0, 6.08, 0] });
      sb.add('steel_galv', new THREE.CylinderGeometry(0.2, 0.24, 0.26, 8), { p: [0, 5.65, 0] });
      sb.add(matAmberGlow, new THREE.SphereGeometry(0.22, 10, 8), { p: [0, 5.42, 0] }, 1, {
        raw: true,
        cast: false,
      });
    } else {
      sb.add('wood_pallet', bevelBox(1.18, 0.16, 0.98, 0.015), { p: [0, 0.08, 0] });
      sb.add('paint_grey', bevelBox(1.1, 0.86, 0.9, 0.03), { p: [0, 0.59, 0] });
      sb.add('steel_dark', bevelBox(1.16, 0.1, 0.96, 0.015), { p: [0, 1.0, 0] });
    }

    const spec = MINE_PROP_SIZES[name] || [1, 1, 1, 'paint_grey', 'metal'];
    return sb.finish({
      size: [spec[0], spec[1], spec[2]],
      grime: 0.85,
      surface: spec[4] || 'metal',
    });
  }

  return {
    names: () => Object.keys(MINE_PROP_SIZES),
    has: (name) => !!MINE_PROP_SIZES[name],
    sizeOf: (name) => MINE_PROP_SIZES[name] || null,
    build,
  };
}

export function showcaseMineProps(ctx: GameContext): ShowcaseResult {
  const names = ctx.props.names();
  let x = -6;
  for (const name of names) {
    const obj = ctx.props.build(name);
    obj.position.set(x, 0, 0);
    ctx.scene.add(obj);
    x += 3.5;
  }
  return { cam: [0, 3.5, 13], target: [1, 2, 0] };
}
