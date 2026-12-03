precision highp float;

uniform float uTime;
uniform vec3 uMoonDir;
uniform vec3 uPlayerPos;
uniform float uInWater;
uniform vec3 uGlowPos[8];
uniform vec3 uGlowCol[8];
uniform vec3 uPulseOrigin;
uniform float uPulseRadius;
uniform float uPulseStrength;
uniform vec4 uRipples[12];

uniform sampler2D tRefl;
uniform mat4 uReflMatrix;
uniform float uReflOn;

uniform vec3 uFogNearColor;
uniform vec3 uFogMidColor;
uniform vec3 uFogFarColor;
uniform vec3 uFogCyanColor;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

float vNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float waterHeightFbm(vec2 p, float t) {
  vec2 f1 = p * 1.15 + vec2(sin(p.y * 0.45) * 0.35, -t * 0.92);
  vec2 f2 = p * 2.45 + vec2(t * 0.48, -t * 1.45);
  vec2 f3 = p * 5.20 + vec2(-t * 0.85, -t * 2.15);
  vec2 f4 = p * 10.5 + vec2(t * 1.35, t * 0.95);
  return vNoise(f1) * 0.46 + vNoise(f2) * 0.28 + vNoise(f3) * 0.16 + vNoise(f4) * 0.10;
}

float causticsPattern(vec2 p, float t) {
  float a = vNoise(p * 2.6 + vec2(t * 0.35, -t * 0.72));
  float b = vNoise(p * 3.8 - vec2(t * 0.48, t * 0.61));
  float c = 1.0 - abs(a - b) * 2.8;
  return pow(clamp(c, 0.0, 1.0), 3.2);
}

void main() {
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 viewDir = -V;
  float dist = length(cameraPosition - vWorldPos);
  vec3 moonDir = normalize(uMoonDir);

  float shore = clamp(vColor.r, 0.0, 1.0);
  // Smoothly damp ripples & normal perturbation toward shoreline so edges never twitch or shimmer-pop
  float edgeDamp = 1.0 - smoothstep(0.45, 0.90, shore);

  float eps = 0.075;
  float h0 = waterHeightFbm(vWorldPos.xz, uTime);
  float hx = waterHeightFbm(vWorldPos.xz + vec2(eps, 0.0), uTime);
  float hz = waterHeightFbm(vWorldPos.xz + vec2(0.0, eps), uTime);
  vec2 grad = vec2((hx - h0), (hz - h0)) / eps * 0.24 * (0.35 + 0.65 * edgeDamp);

  float rippleCrest = 0.0;
  float rippleFoam = 0.0;
  for (int i = 0; i < 12; i++) {
    vec4 rp = uRipples[i];
    if (rp.w > 0.006) {
      vec2 delta = vWorldPos.xz - rp.xy;
      float d = length(delta);
      float rad = 0.14 + rp.z * 2.65;
      float fade = rp.w * smoothstep(5.4, 0.15, rad) * edgeDamp;
      float env = exp(-pow((d - rad) * 2.1, 2.0)) * fade;
      float phase = (d - rad) * 15.5;
      float slope = cos(phase) * env;
      float crest = pow(max(0.0, sin(phase)), 3.0) * env;
      if (d > 0.008) {
        grad += (delta / d) * slope * 0.54;
      }
      rippleCrest += crest;
      rippleFoam += exp(-pow((d - rad) * 7.0, 2.0)) * fade * 0.44;
    }
  }

  // Live wading wake ONLY when moving (uInWater scales smoothly to 0 when standing still)
  if (uInWater > 0.01) {
    vec2 dp = vWorldPos.xz - uPlayerPos.xz;
    float d = length(dp);
    float wakeEnv = smoothstep(1.85, 0.12, d) * uInWater * edgeDamp;
    float wakeWave = sin(d * 13.0 - uTime * 8.5);
    if (d > 0.01) {
      grad += (dp / d) * cos(d * 13.0 - uTime * 8.5) * wakeEnv * 0.38;
    }
    rippleCrest += max(0.0, wakeWave) * wakeEnv * 0.58;
    rippleFoam += smoothstep(0.55, 0.15, d) * uInWater * edgeDamp * 0.36;
  }

  vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
  vec3 R = reflect(-V, N);
  float ndv = max(dot(N, V), 0.0);
  float fresnel = 0.04 + 0.96 * pow(1.0 - ndv, 4.0);

  vec3 reflCol;
  if (uReflOn > 0.5) {
    vec4 rp = uReflMatrix * vec4(vWorldPos, 1.0);
    vec2 rUv = rp.xy / max(rp.w, 1e-4);
    rUv += N.xz * vec2(0.068, 0.115) * (0.4 + 0.6 * edgeDamp);
    rUv = clamp(rUv, vec2(0.004), vec2(0.996));
    reflCol = texture2D(tRefl, rUv).rgb * 0.88;
  } else {
    vec3 reflZenith = vec3(0.03, 0.035, 0.13);
    vec3 reflHorizon = mix(vec3(0.18, 0.08, 0.32), vec3(0.10, 0.44, 0.66), pow(max(dot(R, moonDir), 0.0), 2.4));
    reflCol = mix(reflHorizon, reflZenith, clamp(R.y * 1.5, 0.0, 1.0));
  }

  float caust = causticsPattern(vWorldPos.xz, uTime);
  vec3 waterBody = vec3(0.008, 0.022, 0.068) + vec3(0.055, 0.24, 0.36) * caust * 0.55 * edgeDamp;

  vec3 col = mix(waterBody, reflCol, clamp(0.16 + 0.82 * fresnel, 0.0, 0.96));

  float moonSpec = pow(max(dot(R, moonDir), 0.0), 180.0);
  float moonBroad = pow(max(dot(R, moonDir), 0.0), 34.0);
  col += vec3(0.75, 0.96, 1.25) * (moonSpec * 1.65 + moonBroad * 0.14);

  for (int i = 0; i < 8; i++) {
    vec3 toLight = uGlowPos[i] - vWorldPos;
    float d2 = dot(toLight, toLight);
    float d = sqrt(max(d2, 1e-4));
    vec3 L = toLight / d;
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 64.0);
    float atten = 1.0 / (1.0 + 0.12 * d + 0.055 * d2);
    col += uGlowCol[i] * atten * (0.12 + 1.65 * spec);
  }

  col += vec3(0.28, 0.92, 1.15) * (rippleCrest * 0.52 + rippleFoam * 0.48);

  // Calm, steady soft shoreline blend without noisy edge-flicker
  float shoreLine = smoothstep(0.62, 0.84, shore) * (1.0 - smoothstep(0.84, 0.98, shore));
  col += vec3(0.18, 0.58, 0.80) * shoreLine * 0.26;

  if (uPulseStrength > 0.001) {
    float pDist = length(vWorldPos - uPulseOrigin);
    float band = exp(-pow((pDist - uPulseRadius) * 0.65, 2.0));
    col += vec3(0.42, 0.98, 1.22) * band * uPulseStrength * 1.45 * edgeDamp;
  }

  float fMid = smoothstep(24.0, 70.0, dist);
  float fFar = smoothstep(55.0, 130.0, dist);
  float moonHoriz = pow(max(dot(normalize(vec3(viewDir.x, 0.0, viewDir.z)), normalize(vec3(moonDir.x, 0.0, moonDir.z))), 0.0), 2.0);
  vec3 fogCol = mix(uFogNearColor, uFogMidColor, fMid);
  fogCol = mix(fogCol, mix(uFogFarColor, uFogCyanColor, moonHoriz * 0.72), fFar);
  col = mix(col, fogCol, clamp(fMid * 0.40 + fFar * 0.76, 0.0, 0.90));

  float shoreFeather = 1.0 - smoothstep(0.68, 0.98, shore);
  float alpha = clamp((0.52 + 0.44 * fresnel + rippleFoam * 0.22) * shoreFeather, 0.0, 0.97);

  gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
}
