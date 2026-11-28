/**
 * Three.js MeshStandardMaterial ShaderChunk injection for macro variation, ground-splash grime, rain wetness, triplanar projection, and alpha-cut mip preservation.
 * MeshStandardMaterial 着色器补丁：世界坐标宏观扰动、地面污渍、雨水湿滑与水珠高光、三平面投影与铁丝网 Alpha 保真抗锯齿。
 */

import * as THREE from 'three';
import SL_VERTEX_PARS from './shaders/surface-patch-vert-pars.chunk.glsl?raw';
import SL_VERTEX_PROJECT from './shaders/surface-patch-vert-project.chunk.glsl?raw';
import SL_FRAG_PARS from './shaders/surface-patch-frag-pars.chunk.glsl?raw';
import SL_FRAG_MAP from './shaders/surface-patch-frag-map.chunk.glsl?raw';
import SL_FRAG_ROUGHNESS from './shaders/surface-patch-frag-roughness.chunk.glsl?raw';
import SL_FRAG_METALNESS from './shaders/surface-patch-frag-metalness.chunk.glsl?raw';
import SL_FRAG_NORMAL from './shaders/surface-patch-frag-normal.chunk.glsl?raw';

const SL_FRAG_AO = THREE.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', 'slORM.r');

/** Inject Saltline surface uniforms & GLSL chunks into a compiled MeshStandardMaterial program. */
export function applyPatch(
  shader: THREE.WebGLProgramParametersWithUniforms,
  uniforms: Record<string, THREE.IUniform>,
): void {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${SL_VERTEX_PARS}`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${SL_VERTEX_PROJECT}`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${SL_FRAG_PARS}`)
    .replace('#include <map_fragment>', SL_FRAG_MAP)
    .replace('#include <roughnessmap_fragment>', SL_FRAG_ROUGHNESS)
    .replace('#include <metalnessmap_fragment>', SL_FRAG_METALNESS)
    .replace('#include <normal_fragment_maps>', SL_FRAG_NORMAL)
    .replace('#include <aomap_fragment>', SL_FRAG_AO);
}
