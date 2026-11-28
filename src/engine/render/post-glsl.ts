/**
 * GLSL fragment/vertex shaders for the 11-pass HDR post-processing pipeline.
 * HDR 多通道后处理管线的全部 GLSL 着色器源码（深度线性化、SSAO、体积雾、双边滤波、运动模糊、Karis Bloom、眼适应、AgX/ACES、FXAA）。
 */

import { HORIZON_GLSL, NOISE_GLSL } from './sky-shader.js';
import fullscreenVertRaw from './shaders/fullscreen.vert.glsl?raw';
import commonChunkRaw from './shaders/post-common.chunk.glsl?raw';
import exposureChunkRaw from './shaders/exposure.chunk.glsl?raw';
import depth_copy_frag_raw from './shaders/depth-copy.frag.glsl?raw';
import depth_half_frag_raw from './shaders/depth-half.frag.glsl?raw';
import ssao_frag_raw from './shaders/ssao.frag.glsl?raw';
import volumetric_fog_frag_raw from './shaders/volumetric-fog.frag.glsl?raw';
import bilateral_blur_frag_raw from './shaders/bilateral-blur.frag.glsl?raw';
import composite_frag_raw from './shaders/composite.frag.glsl?raw';
import motion_blur_frag_raw from './shaders/motion-blur.frag.glsl?raw';
import bloom_down_frag_raw from './shaders/bloom-down.frag.glsl?raw';
import bloom_up_frag_raw from './shaders/bloom-up.frag.glsl?raw';
import anamorphic_streak_frag_raw from './shaders/anamorphic-streak.frag.glsl?raw';
import eye_adapt_frag_raw from './shaders/eye-adapt.frag.glsl?raw';
import lens_dirt_frag_raw from './shaders/lens-dirt.frag.glsl?raw';
import tonemap_grade_frag_raw from './shaders/tonemap-grade.frag.glsl?raw';
import final_fxaa_frag_raw from './shaders/final-fxaa.frag.glsl?raw';

export const POST_MARKER = '// SALTLINE_POST';
const DEPTH_THRESHOLD_COPY = '0.05';
const DEPTH_THRESHOLD_HALF = '0.05';

function expandPostShader(src: string): string {
  return src
    .replaceAll('/*__COMMON__*/', COMMON_GLSL)
    .replaceAll('/*__EXPOSURE__*/', EXPOSURE_GLSL)
    .replaceAll('/*__HORIZON__*/', HORIZON_GLSL)
    .replaceAll('/*__NOISE__*/', NOISE_GLSL)
    .replaceAll('/*__DEPTH_THRESHOLD_COPY__*/', DEPTH_THRESHOLD_COPY)
    .replaceAll('/*__DEPTH_THRESHOLD_HALF__*/', DEPTH_THRESHOLD_HALF);
}

export const FULLSCREEN_VERT = fullscreenVertRaw;

export const COMMON_GLSL = commonChunkRaw;

export const EXPOSURE_GLSL = exposureChunkRaw;

export const DEPTH_COPY_FRAG = expandPostShader(depth_copy_frag_raw);

export const DEPTH_HALF_FRAG = expandPostShader(depth_half_frag_raw);

export const SSAO_FRAG = expandPostShader(ssao_frag_raw);

export const VOLUMETRIC_FOG_FRAG = expandPostShader(volumetric_fog_frag_raw);

export const BILATERAL_BLUR_FRAG = expandPostShader(bilateral_blur_frag_raw);

export const COMPOSITE_FRAG = expandPostShader(composite_frag_raw);

export const MOTION_BLUR_FRAG = expandPostShader(motion_blur_frag_raw);

export const BLOOM_DOWN_FRAG = expandPostShader(bloom_down_frag_raw);

export const BLOOM_UP_FRAG = expandPostShader(bloom_up_frag_raw);

export const ANAMORPHIC_STREAK_FRAG = expandPostShader(anamorphic_streak_frag_raw);

export const EYE_ADAPT_FRAG = expandPostShader(eye_adapt_frag_raw);

export const LENS_DIRT_FRAG = expandPostShader(lens_dirt_frag_raw);

export const TONEMAP_GRADE_FRAG = expandPostShader(tonemap_grade_frag_raw);

export const FINAL_FXAA_FRAG = expandPostShader(final_fxaa_frag_raw);
