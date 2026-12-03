precision highp float;

uniform float uTime;
uniform vec3 uMoonDir;
uniform vec3 uGlowPos[8];
uniform vec3 uGlowCol[8];
uniform vec4 uFootprints[10];
uniform vec3 uPulseOrigin;
uniform float uPulseRadius;
uniform float uPulseStrength;
uniform float uThreatMix;

uniform sampler2D tShadow;
uniform mat4 uShadowMatrix;
uniform float uHasShadow;

uniform vec3 uFogNearColor;
uniform vec3 uFogMidColor;
uniform vec3 uFogFarColor;
uniform vec3 uFogCyanColor;
uniform vec3 uMistColor;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying float vSway;
varying float vTouch;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

// 4x4 Bayer screen-space stipple dither threshold for smooth camera-proximity transparency
float bayer4x4(vec2 fragCoord) {
  vec2 c = mod(floor(fragCoord), 4.0);
  int x = int(c.x);
  int y = int(c.y);
  int idx = y * 4 + x;
  if (idx == 0) return 0.0 / 16.0;
  if (idx == 1) return 8.0 / 16.0;
  if (idx == 2) return 2.0 / 16.0;
  if (idx == 3) return 10.0 / 16.0;
  if (idx == 4) return 12.0 / 16.0;
  if (idx == 5) return 4.0 / 16.0;
  if (idx == 6) return 14.0 / 16.0;
  if (idx == 7) return 6.0 / 16.0;
  if (idx == 8) return 3.0 / 16.0;
  if (idx == 9) return 11.0 / 16.0;
  if (idx == 10) return 1.0 / 16.0;
  if (idx == 11) return 9.0 / 16.0;
  if (idx == 12) return 15.0 / 16.0;
  if (idx == 13) return 7.0 / 16.0;
  if (idx == 14) return 13.0 / 16.0;
  return 5.0 / 16.0;
}

float unpackDepthRGBA(vec4 rgba) {
  return dot(rgba, vec4(0.99609375, 0.99609375 / 256.0, 0.99609375 / 65536.0, 1.0 / 16777216.0));
}

float sampleMoonShadow(vec3 wp, vec3 N) {
  if (uHasShadow < 0.5) return 1.0;
  vec4 sc = uShadowMatrix * vec4(wp + N * 0.085, 1.0);
  if (sc.w <= 0.0) return 1.0;
  vec3 proj = sc.xyz / sc.w;
  if (proj.x < 0.01 || proj.x > 0.99 || proj.y < 0.01 || proj.y > 0.99 || proj.z < 0.0 || proj.z > 1.0) return 1.0;

  float bias = 0.0014;
  float spread = 0.0011;
  float lit = 0.0;
  lit += step(proj.z - bias, unpackDepthRGBA(texture2D(tShadow, proj.xy + vec2(-spread, -spread * 0.6))));
  lit += step(proj.z - bias, unpackDepthRGBA(texture2D(tShadow, proj.xy + vec2(spread, -spread * 0.5))));
  lit += step(proj.z - bias, unpackDepthRGBA(texture2D(tShadow, proj.xy + vec2(-spread * 0.5, spread))));
  lit += step(proj.z - bias, unpackDepthRGBA(texture2D(tShadow, proj.xy + vec2(spread * 0.6, spread))));
  return lit * 0.25;
}

void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 viewDir = -V;
  vec3 moonDir = normalize(uMoonDir);
  float dist = length(cameraPosition - vWorldPos);

  // Camera-proximity stipple dither fade for foliage/branches/props near lens (keeps ground underfoot solid)
  if (dist < 1.55 && (vSway > 0.01 || vWorldPos.y > cameraPosition.y - 1.15)) {
    float nearVis = smoothstep(0.32, 1.50, dist);
    if (nearVis <= bayer4x4(gl_FragCoord.xy)) discard;
  }

  float grain = (hash31(floor(vWorldPos * 14.0)) - 0.5) * 0.04;
  vec3 baseCol = max(vColor * (1.0 + grain), vec3(0.006));

  float shadow = sampleMoonShadow(vWorldPos, N);
  float shadowVis = 0.26 + 0.74 * shadow;

  float ndl = dot(N, moonDir);
  float wrapDiff = smoothstep(-0.22, 0.92, ndl * 0.58 + 0.34);
  vec3 shadowIndigo = mix(vec3(0.036, 0.032, 0.125), vec3(0.042, 0.016, 0.095), uThreatMix);
  vec3 moonTint = vec3(0.46, 0.78, 1.12);
  vec3 hemiTop = vec3(0.095, 0.082, 0.26);
  vec3 hemiBot = vec3(0.024, 0.042, 0.115);
  float hemi = N.y * 0.5 + 0.5;
  vec3 ambient = mix(hemiBot, hemiTop, hemi) * 0.58;

  vec3 lit = baseCol * (ambient + mix(shadowIndigo, moonTint * 1.15, wrapDiff * shadowVis));

  // Ori backlit subsurface translucency + physical touch bioluminescent glow on brushed foliage!
  if (vSway > 0.03) {
    float trans = pow(max(dot(-V, moonDir), 0.0), 2.8) * min(vSway * 2.0, 1.0) * (0.4 + 0.6 * shadow);
    lit += vec3(0.18, 0.76, 0.96) * baseCol * trans * 2.1;
  }
  if (vTouch > 0.005) {
    lit += vec3(0.28, 0.96, 1.15) * vTouch * 0.95;
  }

  // Luminous origami Fresnel rim light
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.75);
  float flatMask = 1.0 - smoothstep(0.60, 0.93, N.y) * 0.86;
  float moonRimBias = 0.35 + 0.65 * max(dot(N, moonDir), 0.0);
  vec3 rimCol = mix(vec3(0.26, 0.32, 0.88), vec3(0.32, 0.92, 1.10), 0.52 + 0.48 * max(N.y, 0.0));
  lit += rimCol * fresnel * flatMask * (0.22 + 0.44 * moonRimBias) * (0.45 + 0.55 * shadow);

  // Glowing bioluminescent moss footprints left on the ground where player walks & lands!
  if (N.y > 0.52 && vSway < 0.02) {
    for (int i = 0; i < 10; i++) {
      vec4 fp = uFootprints[i];
      if (fp.w > 0.01) {
        float d = length(vWorldPos.xz - fp.xy);
        float core = exp(-d * d * 7.5);
        float expandR = 0.22 + fp.z * 0.85;
        float ring = exp(-pow((d - expandR) * 6.5, 2.0)) * smoothstep(1.4, 0.0, fp.z);
        lit += vec3(0.22, 0.92, 1.15) * (core * 0.75 + ring * 0.55) * fp.w;
      }
    }
  }

  // 8 dynamic bioluminescent point lights
  for (int i = 0; i < 8; i++) {
    vec3 toLight = uGlowPos[i] - vWorldPos;
    float d2 = dot(toLight, toLight);
    float d = sqrt(max(d2, 1e-4));
    vec3 L = toLight / d;
    float atten = 1.0 / (1.0 + 0.12 * d + 0.062 * d2);
    float ndg = max(dot(N, L), 0.0) * 0.84 + 0.16;
    lit += uGlowCol[i] * (baseCol * 1.9 + vec3(0.010, 0.012, 0.026)) * atten * ndg * 1.45;
    lit += uGlowCol[i] * atten * fresnel * flatMask * 0.28;
  }

  // Interactive Ori x Fe singing resonance wave
  if (uPulseStrength > 0.001) {
    float pDist = length(vWorldPos - uPulseOrigin);
    float band = exp(-pow((pDist - uPulseRadius) * 0.62, 2.0));
    vec3 waveCol = mix(vec3(0.28, 0.96, 1.15), vec3(1.18, 0.92, 0.42), smoothstep(0.32, 0.9, band));
    lit += waveCol * band * uPulseStrength * (1.25 + 0.85 * fresnel);
  }

  // 3-stop atmospheric perspective fog
  float fNear = smoothstep(14.0, 42.0, dist);
  float fMid = smoothstep(28.0, 72.0, dist);
  float fFar = smoothstep(54.0, 134.0, dist);
  float moonHorizon = pow(max(dot(normalize(vec3(viewDir.x, 0.0, viewDir.z)), normalize(vec3(moonDir.x, 0.0, moonDir.z))), 0.0), 2.0);
  vec3 farFogCol = mix(uFogFarColor, uFogCyanColor, moonHorizon * 0.72);
  vec3 fogCol = mix(uFogNearColor, uFogMidColor, fMid);
  fogCol = mix(fogCol, farFogCol, fFar);
  float fogFactor = clamp(fNear * 0.14 + fMid * 0.44 + fFar * 0.78, 0.0, 0.93);

  float valleyMist = exp(-max(vWorldPos.y + 0.4, 0.0) * 0.48) * smoothstep(12.0, 44.0, dist);
  fogCol = mix(fogCol, uMistColor, clamp(valleyMist * 0.40, 0.0, 0.52));
  fogFactor = clamp(fogFactor + valleyMist * 0.13, 0.0, 0.94);

  vec3 finalCol = mix(lit, fogCol, fogFactor);
  gl_FragColor = vec4(max(finalCol, vec3(0.0)), 1.0);
}
