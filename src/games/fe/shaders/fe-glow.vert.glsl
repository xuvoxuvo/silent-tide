precision highp float;

attribute vec3 aColor;
attribute float aSway;

uniform float uTime;
uniform vec3 uPlayerPos;
uniform vec3 uPlayerVel;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying float vSway;
varying float vTouch;

void main() {
  vec4 worldBase = modelMatrix * vec4(position, 1.0);
  float touchFactor = 0.0;

  if (aSway > 0.001) {
    float gust = 0.55 + 0.45 * sin(uTime * 1.05 - worldBase.x * 0.13 - worldBase.z * 0.11);
    float w1 = sin(uTime * 1.65 + worldBase.x * 0.35 + worldBase.z * 0.25);
    float w2 = cos(uTime * 1.25 + worldBase.z * 0.42);
    worldBase.x += w1 * 0.12 * aSway * (0.7 + 0.85 * gust);
    worldBase.z += w2 * 0.095 * aSway * (0.7 + 0.85 * gust);

    if (aSway > 0.10) {
      vec2 toVert = worldBase.xz - uPlayerPos.xz;
      float dHoriz = length(toVert);
      float dy = abs(worldBase.y - (uPlayerPos.y + 0.75));
      if (dHoriz < 2.65 && dy < 2.6) {
        float push = smoothstep(2.65, 0.18, dHoriz) * smoothstep(2.6, 0.5, dy);
        vec2 pushDir = dHoriz > 0.01 ? (toVert / dHoriz) : vec2(1.0, 0.0);
        float speed = length(uPlayerVel.xz);
        vec2 sweep = speed > 0.25 ? normalize(uPlayerVel.xz) * 0.45 : vec2(0.0);
        vec2 finalDir = normalize(pushDir + sweep + vec2(1e-4, 0.0));
        float spring = 1.0 + sin(uTime * 11.5 - dHoriz * 5.0) * 0.22 * (0.35 + min(speed * 0.18, 0.65));
        float bend = push * min(aSway * 2.5, 1.15) * 1.12 * spring;
        worldBase.xz += finalDir * bend;
        worldBase.y -= bend * 0.42;
        touchFactor = push;
      }
    }
  }

  vWorldPos = worldBase.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vColor = aColor;
  vSway = aSway;
  vTouch = touchFactor;

  gl_Position = projectionMatrix * viewMatrix * worldBase;
}
