precision highp float;

uniform float uTime;
uniform float uOpacity;

varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float edge = pow(abs(dot(N, V)), 1.65);

  float vFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
  float shimmer = 0.82 + 0.18 * sin(uTime * 0.9 + vUv.x * 12.566 + vWorldPos.y * 0.35);

  float dist = length(cameraPosition - vWorldPos);
  float nearFade = smoothstep(2.5, 8.0, dist);
  float alpha = edge * vFade * shimmer * uOpacity * nearFade;

  gl_FragColor = vec4(vColor * alpha, alpha);
}
