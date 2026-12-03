precision highp float;

attribute vec3 aColor;

uniform float uTime;
uniform vec3 uPlayerPos;
uniform float uInWater;
uniform vec4 uRipples[12];

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;

void main() {
  vec4 worldBase = modelMatrix * vec4(position, 1.0);
  float t = uTime;
  // Pin shore boundary vertices smoothly to 0 displacement so water edges never twitch/Z-fight against banks
  float edgeDamp = smoothstep(0.92, 0.25, clamp(aColor.r, 0.0, 1.0));

  float w1 = sin(worldBase.z * 1.45 - t * 2.1 + worldBase.x * 0.9) * 0.012;
  float w2 = cos(worldBase.x * 2.8 - worldBase.z * 2.1 - t * 1.75) * 0.008;
  float w3 = sin((worldBase.x + worldBase.z) * 4.4 - t * 3.1) * 0.004;
  float h = (w1 + w2 + w3) * edgeDamp;

  for (int i = 0; i < 12; i++) {
    vec4 rp = uRipples[i];
    if (rp.w > 0.01) {
      float d = length(worldBase.xz - rp.xy);
      float rad = 0.14 + rp.z * 2.65;
      float env = exp(-pow((d - rad) * 2.4, 2.0)) * rp.w * smoothstep(5.4, 0.2, rad);
      h += sin((d - rad) * 14.0) * env * 0.028 * edgeDamp;
    }
  }

  // Only displace bow-wave when player is actively moving through water (uInWater gated by movement speed)
  if (uInWater > 0.01) {
    float dp = length(worldBase.xz - uPlayerPos.xz);
    h += sin(dp * 10.0 - t * 7.5) * smoothstep(1.5, 0.15, dp) * uInWater * 0.022 * edgeDamp;
  }

  worldBase.y += h;
  vWorldPos = worldBase.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vColor = aColor;
  gl_Position = projectionMatrix * viewMatrix * worldBase;
}
