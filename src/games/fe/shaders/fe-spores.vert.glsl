precision highp float;

attribute vec3 aColor;
attribute float aPhase;
attribute float aSize;

uniform float uTime;
uniform float uPixelRatio;
uniform vec3 uPlayerPos;
uniform float uAttractStrength;

varying vec3 vColor;
varying float vAlpha;

void main() {
  vec3 p = position;
  float gust = sin(uTime * 0.85 - p.x * 0.12 - p.z * 0.10);
  p.x += sin(uTime * 0.55 + aPhase * 6.283) * 0.72 + gust * 0.35;
  p.y += sin(uTime * 0.82 + aPhase * 11.3) * 0.48 + mod(uTime * 0.20 + aPhase * 4.0, 3.6) * 0.25;
  p.z += cos(uTime * 0.48 + aPhase * 8.1) * 0.72;

  // Singing resonance draws nearby firefly spores into a swirling luminous aura around the player
  if (uAttractStrength > 0.005) {
    vec3 target = uPlayerPos + vec3(cos(uTime * 2.2 + aPhase * 18.0) * 1.8, 1.15 + sin(uTime * 2.6 + aPhase * 9.0) * 0.55, sin(uTime * 2.2 + aPhase * 18.0) * 1.8);
    float d = length(p - uPlayerPos);
    float pull = smoothstep(14.5, 1.8, d) * uAttractStrength * 0.62;
    p = mix(p, target, pull);
  }

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float dist = max(-mv.z, 0.5);
  float pulse = 0.55 + 0.45 * sin(uTime * 2.4 + aPhase * 25.13);

  gl_PointSize = clamp(aSize * uPixelRatio * (108.0 / dist) * (0.8 + 0.35 * pulse), 1.5, 9.8);
  gl_Position = projectionMatrix * mv;

  vColor = aColor * (1.20 + 0.70 * pulse + uAttractStrength * 0.35);
  vAlpha = pulse * smoothstep(86.0, 18.0, dist) * smoothstep(1.8, 4.4, dist);
}
