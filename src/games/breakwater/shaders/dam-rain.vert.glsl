uniform float uTime;
uniform float uRain;
uniform float uPix;
uniform vec3 uVel;
uniform vec3 uBox;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uAmb;
uniform vec3 uBoxMin[4];
uniform vec3 uBoxMax[4];
attribute vec4 aSeed;
varying vec3 vCol;
varying float vA;
varying vec2 vUv;

bool bwInside(vec3 p) {
  for (int i = 0; i < 4; i++) {
    if (all(greaterThan(p, uBoxMin[i])) && all(lessThan(p, uBoxMax[i]))) return true;
  }
  return false;
}

float bwPhase(float c) {
  float g = 0.72;
  return (1.0 - g * g) / (12.566 * pow(1.0 + g * g - 2.0 * g * c, 1.5));
}

void main() {
  vUv = position.xy;
  float sp = 0.82 + 0.36 * aSeed.w;
  vec3 vel = uVel * sp;
  vec3 p = aSeed.xyz * uBox + vel * uTime;
  p = mod(p - cameraPosition + 0.5 * uBox, uBox) - 0.5 * uBox + cameraPosition;
  float len = 0.034 * length(vel);
  float kill = fract(aSeed.w * 7.13 + aSeed.x) > uRain ? 1.0 : 0.0;
  if (bwInside(p)) kill = 1.0;
  if (p.y < -1.8) kill = 1.0;

  vec3 dir = normalize(vel);
  vec3 toP = p - cameraPosition;
  float dist = length(toP);
  vec3 side = normalize(cross(dir, toP));
  float w0 = 0.0055 + 0.004 * fract(aSeed.w * 3.7);
  float w = max(w0, dist * uPix * 0.75);
  vec3 wp = p + dir * (len * (position.y - 0.5)) + side * (w * position.x);
  float a = (w0 / w) * smoothstep(0.7, 2.5, dist) * (1.0 - smoothstep(0.38, 0.5, dist / uBox.x));
  float c = dot(toP / max(dist, 1e-3), uSunDir);
  vCol = uAmb + uSunCol * bwPhase(c);
  vA = a * (0.58 + 0.42 * fract(aSeed.w * 13.3));
  gl_Position = kill > 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
