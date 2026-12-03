precision highp float;

varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r2 = dot(d, d);
  if (r2 > 0.25) discard;

  float core = exp(-r2 * 36.0);
  float halo = smoothstep(0.25, 0.02, r2) * 0.32;
  float a = (core + halo) * vAlpha;

  gl_FragColor = vec4(vColor * a, a);
}
