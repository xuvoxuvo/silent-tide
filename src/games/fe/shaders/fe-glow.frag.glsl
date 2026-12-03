precision highp float;

uniform float uTime;
uniform float uIntensity;
uniform float uPulseSpeed;
uniform vec3 uMoonDir;
uniform vec3 uPulseOrigin;
uniform float uPulseRadius;
uniform float uPulseStrength;

uniform vec3 uFogMidColor;
uniform vec3 uFogFarColor;
uniform vec3 uFogCyanColor;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying float vSway;
varying float vTouch;

float bayer4x4(vec2 fragCoord) {
  vec2 c = mod(floor(fragCoord), 4.0);
  int idx = int(c.y) * 4 + int(c.x);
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

void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 viewDir = -V;
  float dist = length(cameraPosition - vWorldPos);

  if (dist < 1.45) {
    float nearVis = smoothstep(0.28, 1.40, dist);
    if (nearVis <= bayer4x4(gl_FragCoord.xy)) discard;
  }

  float breath = 0.86 + 0.18 * sin(uTime * uPulseSpeed + vWorldPos.x * 0.6 + vWorldPos.z * 0.6);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 1.8);

  // Touching glowing flowers/reeds makes them flare radiantly!
  float boost = 1.0 + vTouch * 1.35;
  if (uPulseStrength > 0.001) {
    float pDist = length(vWorldPos - uPulseOrigin);
    float band = exp(-pow((pDist - uPulseRadius) * 0.55, 2.0));
    boost += band * uPulseStrength * 1.9;
  }

  vec3 emissive = vColor * uIntensity * breath * boost * (0.85 + 0.55 * rim);

  float farFade = smoothstep(35.0, 125.0, dist);
  vec3 moonDir = normalize(uMoonDir);
  float moonHoriz = pow(max(dot(normalize(vec3(viewDir.x, 0.0, viewDir.z)), normalize(vec3(moonDir.x, 0.0, moonDir.z))), 0.0), 2.2);
  vec3 fogCol = mix(uFogMidColor, mix(uFogFarColor, uFogCyanColor, moonHoriz * 0.68), smoothstep(45.0, 120.0, dist));
  vec3 finalCol = mix(emissive, fogCol, farFade * 0.65);

  gl_FragColor = vec4(max(finalCol, vec3(0.0)), 1.0);
}
