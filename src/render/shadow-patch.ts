/**
 * Custom PCSS (Percentage-Closer Soft Shadows) ShaderChunk injection for directional sun light.
 * 自定义 PCSS 软阴影 ShaderChunk 注入（16 taps + 8 blocker search taps）。
 */

import * as THREE from 'three';
import { SUN } from '../core/config.js';
import type { ShadowFrustum } from '../core/types.js';

export const SHADOW_MARKER = '// SALTLINE_SHADOW';
let originalShadowChunk: string | null = null;

/** Fit the directional shadow orthographic frustum tightly around gameplay + caster bounds. */
export function fitSunShadowFrustum(
  sunLight: THREE.DirectionalLight,
  recvMin: THREE.Vector3,
  recvMax: THREE.Vector3,
  casterMin: THREE.Vector3,
  casterMax: THREE.Vector3
): ShadowFrustum {
  const dir = SUN.dir.clone().normalize();
  const center = recvMin.clone().add(recvMax).multiplyScalar(0.5);

  sunLight.target.position.copy(center);
  sunLight.position.copy(center).addScaledVector(dir, 200);
  sunLight.updateMatrixWorld(true);
  sunLight.target.updateMatrixWorld(true);

  const lightView = new THREE.Matrix4().lookAt(sunLight.position, center, new THREE.Vector3(0, 1, 0));
  lightView.setPosition(sunLight.position);
  lightView.invert();

  const corner = new THREE.Vector3();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  const visitCorners = (
    bMin: THREE.Vector3,
    bMax: THREE.Vector3,
    cb: (v: THREE.Vector3) => void
  ): void => {
    for (let i = 0; i < 8; i++) {
      corner
        .set(i & 1 ? bMax.x : bMin.x, i & 2 ? bMax.y : bMin.y, i & 4 ? bMax.z : bMin.z)
        .applyMatrix4(lightView);
      cb(corner);
    }
  };

  visitCorners(recvMin, recvMax, (p) => {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
    minZ = Math.min(minZ, -p.z);
    maxZ = Math.max(maxZ, -p.z);
  });

  visitCorners(casterMin, casterMax, (p) => {
    minZ = Math.min(minZ, -p.z);
  });

  const cam = sunLight.shadow.camera;
  const pad = 1;
  cam.left = minX - pad;
  cam.right = maxX + pad;
  cam.bottom = minY - pad;
  cam.top = maxY + pad;
  cam.near = Math.max(1, minZ - 4);
  cam.far = maxZ + 4;
  cam.updateProjectionMatrix();

  return {
    width: cam.right - cam.left,
    height: cam.top - cam.bottom,
    depth: cam.far - cam.near,
  };
}

/** Patch Three.js r180 shadowmap_pars_fragment with Vogel-disk PCSS + receiver-plane depth bias. */
export function patchPCSS(
  frustum: ShadowFrustum,
  opts: { taps?: number; searchTaps?: number } = {}
): boolean {
  const { taps = 16, searchTaps = 8 } = opts;
  const current = THREE.ShaderChunk.shadowmap_pars_fragment;
  if (originalShadowChunk === null) originalShadowChunk = current;

  const src = originalShadowChunk;
  const fnStart = src.indexOf('float getShadow(');
  const cubeStart = src.indexOf('vec2 cubeToUV');
  let fnEnd = src.lastIndexOf('// cubeToUV()', cubeStart);
  if (fnEnd < fnStart) fnEnd = cubeStart;

  if (fnStart < 0 || cubeStart < 0 || cubeStart < fnStart) {
    console.warn('[render] soft shadows: unexpected Three shader chunk layout, keeping stock PCF');
    return false;
  }

  const pcssChunk = `
	${SHADOW_MARKER}
	const vec2 SL_FRUSTUM = vec2( ${frustum.width.toFixed(3)}, ${frustum.height.toFixed(3)} );   // metres across the shadow map
	const float SL_DEPTH = ${frustum.depth.toFixed(3)};                                       // metres across the depth range
	float slIGN( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
	vec2 slVogel( int i, int n, float phi ) {
		float r = sqrt( ( float( i ) + 0.5 ) / float( n ) );
		float th = float( i ) * 2.39996323 + phi;
		return r * vec2( cos( th ), sin( th ) );
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		shadowCoord.xyz /= shadowCoord.w;
		vec3 sc = shadowCoord.xyz;
		vec3 dx = dFdx( sc ), dy = dFdy( sc );
		bool inFrustum = sc.x >= 0.0 && sc.x <= 1.0 && sc.y >= 0.0 && sc.y <= 1.0;
		if ( ! ( inFrustum && sc.z <= 1.0 ) ) return 1.0;
		// receiver plane depth bias: depth gradient of the receiver in shadow-map uv space
		float det = dx.x * dy.y - dx.y * dy.x;
		vec2 dz = vec2( 0.0 );
		if ( abs( det ) > 1e-12 ) dz = vec2( dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z ) / det;
		vec2 texel = 1.0 / shadowMapSize;
		float maxSlope = 0.0030 / max( texel.x, texel.y );
		dz = clamp( dz, vec2( - maxSlope ), vec2( maxSlope ) );
		float zr = sc.z + shadowBias - ( abs( dz.x ) * texel.x + abs( dz.y ) * texel.y ) * 0.35;
		float phi = slIGN( gl_FragCoord.xy ) * 6.2831853;
		// --- blocker search ---
		vec2 searchR = ( 0.55 * shadowRadius ) / SL_FRUSTUM;
		float blk = 0.0, nb = 0.0;
		for ( int i = 0; i < ${searchTaps}; i ++ ) {
			vec2 o = slVogel( i, ${searchTaps}, phi ) * searchR;
			float d = unpackRGBAToDepth( texture2D( shadowMap, sc.xy + o ) );
			float z = zr + dot( o, dz );
			if ( d < z ) { blk += d; nb += 1.0; }
		}
		if ( nb < 0.5 ) return 1.0;
		float avg = blk / nb;
		// --- penumbra: grows with blocker distance ---
		float distM = max( zr - avg, 0.0 ) * SL_DEPTH;
		float penM = clamp( distM * 0.022 * shadowRadius, 0.012 * shadowRadius, 0.60 * shadowRadius );
		vec2 filtR = max( vec2( penM ) / SL_FRUSTUM, texel * 1.25 );
		float lit = 0.0;
		for ( int i = 0; i < ${taps}; i ++ ) {
			vec2 o = slVogel( i, ${taps}, phi + 1.7 ) * filtR;
			float d = unpackRGBAToDepth( texture2D( shadowMap, sc.xy + o ) );
			lit += step( zr + dot( o, dz ), d );
		}
		lit /= float( ${taps} );
		vec2 e = min( sc.xy, 1.0 - sc.xy );
		lit = mix( 1.0, lit, smoothstep( 0.0, 0.02, min( e.x, e.y ) ) );
		return mix( 1.0, lit, shadowIntensity );
	}

	`;

  THREE.ShaderChunk.shadowmap_pars_fragment = src.slice(0, fnStart) + pcssChunk + src.slice(fnEnd);
  return true;
}

export function restoreShadowChunk(): void {
  if (originalShadowChunk !== null) {
    THREE.ShaderChunk.shadowmap_pars_fragment = originalShadowChunk;
  }
}

export {
  fitSunShadowFrustum as Gy,
  patchPCSS as qy,
  restoreShadowChunk as Xy,
  SHADOW_MARKER as Yy,
};
