uniform float uTime;
uniform float uRain;
uniform float uWetG;
uniform float uReflOn;
uniform float uReflLod;
uniform sampler2D uRefl;
uniform mat4 uReflMatrix;
uniform vec2 uReflScale;
varying vec3 vVbWorld;

float vbRough;
vec2 vbNxz;
float vbPuddle;
float vbWet;

float vbH1(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec3 vbH3(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}

float vbNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(vbH1(i), vbH1(i + vec2(1.0, 0.0)), f.x),
    mix(vbH1(i + vec2(0.0, 1.0)), vbH1(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

vec2 vbRipple(vec2 p, float t, float cell, float seed) {
  vec2 q = p / cell + seed * 13.7;
  vec2 id = floor(q);
  vec2 f = fract(q);
  vec3 h0 = vbH3(id + seed);
  float tt = t * (0.55 + 0.5 * h0.x) + h0.y * 8.0;
  float cyc = floor(tt);
  float life = fract(tt);
  vec3 h = vbH3(id + seed + cyc * 7.13);
  float on = step(h.z, 0.25 + 0.55 * uRain);
  float rmax = mix(0.14, 0.38, h.x * h.x);
  vec2 c = mix(vec2(rmax + 0.06), vec2(0.94 - rmax), h.xy);
  vec2 dv = (f - c) * cell;
  float d = length(dv);
  float r = life * rmax * cell;
  float w = 0.006 + 0.02 * life;
  float x = (d - r) / w;
  float ring = x * exp(-x * x) * 2.2;
  float amp = (1.0 - life);
  amp = amp * amp * on * smoothstep(0.0, 0.08, life);
  return (dv / max(d, 1e-4)) * ring * amp;
}
