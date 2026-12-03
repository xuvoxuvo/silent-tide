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
  // 4-octave flowing brook ripple field (main flow downstream +Z + diagonal cross-ripples)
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

  // Finite-difference multi-octave flowing water normal
  float eps = 0.075;
  float h0 = waterHeightFbm(vWorldPos.xz, uTime);
  float hx = waterHeightFbm(vWorldPos.xz + vec2(eps, 0.0), uTime);
  float hz = waterHeightFbm(vWorldPos.xz + vec2(0.0, eps), uTime);
  vec2 grad = vec2((hx - h0), (hz - h0)) / eps * 0.24;

  // 12 interactive stepping/jumping/singing ripple waves (physical normal bend + crisp caustic highlight)
  float rippleCrest = 0.0;
  float rippleFoam = 0.0;
  for (int i = 0; i < 12; i++) {
    vec4 rp = uRipples[i];
    if (rp.w > 0.006) {
      vec2 delta = vWorldPos.xz - rp.xy;
      float d = length(delta);
      float rad = 0.14 + rp.z * 2.65;
      float fade = rp.w * smoothstep(5.4, 0.15, rad);
      // Multi-ring decaying wave packet (3 tight concentric ripples)
      float env = exp(-pow((d - rad) * 2.1, 2.0)) * fade;
      float phase = (d - rad) * 15.5;
      float slope = cos(phase) * env;
      float crest = pow(max(0.0, sin(phase)), 3.0) * env;
      if (d > 0.008) {
        grad += (delta / d) * slope * 0.58;
      }
      rippleCrest += crest;
      rippleFoam += exp(-pow((d - rad) * 7.0, 2.0)) * fade * 0.48;
    }
  }

  // Continuous live wake around wading player feet
  if (uInWater > 0.01) {
    vec2 dp = vWorldPos.xz - uPlayerPos.xz;
    float d = length(dp);
    float wakeEnv = smoothstep(1.9, 0.12, d) * uInWater;
    float wakeWave = sin(d * 13.0 - uTime * 8.5);
    if (d > 0.01) {
      grad += (dp / d) * cos(d * 13.0 - uTime * 8.5) * wakeEnv * 0.42;
    }
    rippleCrest += max(0.0, wakeWave) * wakeEnv * 0.65;
    rippleFoam += smoothstep(0.55, 0.15, d) * uInWater * 0.42;
  }

  vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
  vec3 R = reflect(-V, N);
  float ndv = max(dot(N, V), 0.0);
  // Physical Schlick Fresnel for water (F0 = 0.02 -> crisp grazing mirror, clear vertical view to riverbed)
  float fresnel = 0.04 + 0.96 * pow(1.0 - ndv, 4.0);

  // Real planar mirror reflection of Spirit Tree, Rune Arch, Log Bridge, Pines & Aurora Sky!
  vec3 reflCol;
  if (uReflOn > 0.5) {
    vec4 rp = uReflMatrix * vec4(vWorldPos, 1.0);
    vec2 rUv = rp.xy / max(rp.w, 1e-4);
    // Ripple normal organically distorts the mirrored world
    rUv += N.xz * vec2(0.075, 0.125);
    rUv = clamp(rUv, vec2(0.004), vec2(0.996));
    reflCol = texture2D(tRefl, rUv).rgb * 0.88;
  } else {
    vec3 reflZenith = vec3(0.03, 0.035, 0.13);
    vec3 reflHorizon = mix(vec3(0.18, 0.08, 0.32), vec3(0.10, 0.44, 0.66), pow(max(dot(R, moonDir), 0.0), 2.4));
    reflCol = mix(reflHorizon, reflZenith, clamp(R.y * 1.5, 0.0, 1.0));
  }

  // Deep translucent sapphire water body + animated underwater caustics web
  float caust = causticsPattern(vWorldPos.xz, uTime);
  vec3 waterBody = vec3(0.008, 0.022, 0.068) + vec3(0.055, 0.24, 0.36) * caust * 0.55;

  // Mix refracted body with real distorted planar reflection via Fresnel
  vec3 col = mix(waterBody, reflCol, clamp(0.16 + 0.82 * fresnel, 0.0, 0.96));

  // Crisp moonlight specular sparkle dancing on wave facets
  float moonSpec = pow(max(dot(R, moonDir), 0.0), 180.0);
  float moonBroad = pow(max(dot(R, moonDir), 0.0), 34.0);
  col += vec3(0.75, 0.96, 1.25) * (moonSpec * 1.65 + moonBroad * 0.14);

  // Dynamic bioluminescent specular glints from Spirit Tree, Rune Arch & flora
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

  // Subtle luminous cyan-pearl highlights along physical ripple crests (organic, not opaque flat rings!)
  col += vec3(0.28, 0.92, 1.15) * (rippleCrest * 0.52 + rippleFoam * 0.48);

  // Organic rippling shore foam along rocky banks (vColor.r = 0 center -> 1 bank)
  float shore = clamp(vColor.r, 0.0, 1.0);
  float shoreNoise = vNoise(vWorldPos.xz * 3.8 + vec2(0.0, -uTime * 0.7));
  float foamEdge = smoothstep(0.66, 0.90, shore + (shoreNoise - 0.5) * 0.14) * (1.0 - smoothstep(0.92, 1.0, shore));
  col += vec3(0.26, 0.76, 0.96) * foamEdge * 0.42;

  // Resonance singing wave sweeping across the brook
  if (uPulseStrength > 0.001) {
    float pDist = length(vWorldPos - uPulseOrigin);
    float band = exp(-pow((pDist - uPulseRadius) * 0.65, 2.0));
    col += vec3(0.42, 0.98, 1.22) * band * uPulseStrength * 1.45;
  }

  // 3-stop Nordic atmospheric fog
  float fMid = smoothstep(24.0, 70.0, dist);
  float fFar = smoothstep(55.0, 130.0, dist);
  float moonHoriz = pow(max(dot(normalize(vec3(viewDir.x, 0.0, viewDir.z)), normalize(vec3(moonDir.x, 0.0, moonDir.z))), 0.0), 2.0);
  vec3 fogCol = mix(uFogNearColor, uFogMidColor, fMid);
  fogCol = mix(fogCol, mix(uFogFarColor, uFogCyanColor, moonHoriz * 0.72), fFar);
  col = mix(col, fogCol, clamp(fMid * 0.40 + fFar * 0.76, 0.0, 0.90));

  // Physically motivated alpha: clear enough vertically to spot pebbles, reflective at grazing angles, feathered at shore
  float shoreFeather = 1.0 - smoothstep(0.80, 1.0, shore);
  float alpha = clamp((0.52 + 0.44 * fresnel + rippleFoam * 0.25 + foamEdge * 0.22) * shoreFeather, 0.0, 0.97);

  gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
}
