uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uFogCol;
varying vec3 vWorld;
varying vec2 vSlope;

float seaH(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float seaN(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(seaH(i), seaH(i + vec2(1.0, 0.0)), f.x),
    mix(seaH(i + vec2(0.0, 1.0)), seaH(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  vec2 xz = vWorld.xz;
  float dist = length(cameraPosition - vWorld);
  vec3 V = normalize(cameraPosition - vWorld);

  // High-frequency storm capillary chop
  vec2 uv1 = xz * 0.65 + vec2(-0.35, 0.18) * uTime;
  vec2 uv2 = xz * 1.45 + vec2(0.22, -0.41) * uTime;
  vec2 chop = vec2(
    seaN(uv1 + vec2(0.05, 0.0)) - seaN(uv1 - vec2(0.05, 0.0)) +
    (seaN(uv2 + vec2(0.05, 0.0)) - seaN(uv2 - vec2(0.05, 0.0))) * 0.55,
    seaN(uv1 + vec2(0.0, 0.05)) - seaN(uv1 - vec2(0.0, 0.05)) +
    (seaN(uv2 + vec2(0.0, 0.05)) - seaN(uv2 - vec2(0.0, 0.05))) * 0.55
  ) * (1.0 - smoothstep(25.0, 110.0, dist)) * 1.8;

  vec3 N = normalize(vec3(-(vSlope.x + chop.x), 1.0, -(vSlope.y + chop.y)));
  vec3 R = reflect(-V, N);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = 0.03 + 0.97 * pow(1.0 - ndv, 4.5);

  vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, smoothstep(0.0, 0.55, max(0.0, R.y)));
  vec3 deepWater = vec3(0.012, 0.025, 0.038);
  vec3 col = mix(deepWater, skyRefl * 0.85, fresnel);

  // Storm spec highlight from low storm break
  vec3 H = normalize(uSunDir + V);
  float spec = pow(max(dot(N, H), 0.0), 120.0);
  col += uSunCol * spec * 1.35 * (1.0 - smoothstep(35.0, 140.0, dist));

  // Seawall surf foam hugging the concrete dam perimeter (|x| <= 16, z in [-36, 34])
  float dx = max(abs(xz.x) - 14.5, 0.0);
  float dz = max(max(xz.y - 31.5, -35.5 - xz.y), 0.0);
  float wallDist = length(vec2(dx, dz));
  float foamNoise = seaN(xz * 0.85 + vec2(uTime * 0.4, -uTime * 0.3));
  float foam = smoothstep(3.2, 0.1, wallDist) * smoothstep(0.35, 0.78, foamNoise + 0.25 * sin(uTime * 2.2 - wallDist));
  col = mix(col, vec3(0.45, 0.52, 0.58), foam * 0.65);

  // Atmospheric distance fog matching SKY.fog
  float fogF = 1.0 - exp(-pow(dist * 0.011, 1.6));
  col = mix(col, uFogCol, clamp(fogF, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}
