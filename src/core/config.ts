/**
 * Core engine constants: world bounds, sun/sky palette, player dimensions, render layers & quality presets.
 * 核心常量：世界边界、太阳/天空配色、玩家尺寸、渲染图层与画质档位。
 */

import * as THREE from 'three';
import type {
  PlayerDimensions,
  QualityName,
  QualityPreset,
  SkyColors,
  SunConfig,
  WorldBounds,
} from './types.js';

export const WORLD: WorldBounds = {
  min: new THREE.Vector3(-40, 0, -30),
  max: new THREE.Vector3(40, 30, 30),
  groundY: 0,
  seaY: -1.6,
  quayX: 30,
};

export const SUN: SunConfig = {
  dir: new THREE.Vector3(0.916, 0.225, 0.331).normalize(),
  color: new THREE.Color(1, 0.72, 0.42),
  intensity: 9,
};

export const SKY: SkyColors = {
  zenith: new THREE.Color(0.055, 0.085, 0.13),
  horizon: new THREE.Color(0.95, 0.55, 0.28),
  horizonAway: new THREE.Color(0.16, 0.22, 0.3),
  fog: new THREE.Color(0.42, 0.47, 0.52),
};

export const PLAYER_DIMS: PlayerDimensions = {
  eye: 1.68,
  crouchEye: 1.05,
  radius: 0.32,
  height: 1.8,
  fov: 74,
  viewFov: 54,
};

export const LAYER_WORLD = 0;
export const LAYER_VIEW = 1;

export const QUALITY_PRESETS: Record<QualityName, QualityPreset> = {
  test: {
    name: 'test',
    scale: 1,
    msaa: 0,
    shadow: 1024,
    tex: 256,
    volSteps: 10,
    ao: true,
    planar: 0.5,
    bloom: true,
    motionBlur: false,
    rain: 0.4,
  },
  low: {
    name: 'low',
    scale: 0.7,
    msaa: 0,
    shadow: 2048,
    tex: 512,
    volSteps: 12,
    ao: false,
    planar: 0,
    bloom: true,
    motionBlur: false,
    rain: 0.5,
  },
  medium: {
    name: 'medium',
    scale: 0.85,
    msaa: 2,
    shadow: 2048,
    tex: 1024,
    volSteps: 16,
    ao: true,
    planar: 0.5,
    bloom: true,
    motionBlur: false,
    rain: 0.8,
  },
  high: {
    name: 'high',
    scale: 1,
    msaa: 4,
    shadow: 4096,
    tex: 1024,
    volSteps: 24,
    ao: true,
    planar: 0.5,
    bloom: true,
    motionBlur: true,
    rain: 1,
  },
  ultra: {
    name: 'ultra',
    scale: 1,
    msaa: 4,
    shadow: 4096,
    tex: 2048,
    volSteps: 40,
    ao: true,
    planar: 1,
    bloom: true,
    motionBlur: true,
    rain: 1,
  },
};

export function pickQuality(requested?: string): QualityPreset {
  if (requested && requested in QUALITY_PRESETS) {
    return { ...QUALITY_PRESETS[requested as QualityName] };
  }
  if (
    /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900)
  ) {
    return { ...QUALITY_PRESETS.low };
  }

  let rendererName = '';
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      rendererName = String(
        dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
      );
      const lose = gl.getExtension('WEBGL_lose_context');
      lose?.loseContext();
    }
  } catch {
    // Fallback to medium/high heuristic if context probe fails
  }

  const isSoftwareOrIntegrated =
    /SwiftShader|llvmpipe|Software|Mali|Adreno|PowerVR/i.test(rendererName) ||
    (/Intel/i.test(rendererName) && !/Arc/i.test(rendererName));

  return { ...(isSoftwareOrIntegrated ? QUALITY_PRESETS.medium : QUALITY_PRESETS.high) };
}

// Legacy symbol aliases preserved for untouched .js gameplay modules
export {
  WORLD as oi,
  SUN as Mn,
  SKY as en,
  PLAYER_DIMS as Pi,
  LAYER_WORLD as vf,
  LAYER_VIEW as zc,
  QUALITY_PRESETS as Pr,
  pickQuality as zy,
};
