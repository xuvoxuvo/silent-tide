uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
  float edge = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 2.2);
  float distFade = smoothstep(0.0, 0.72, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
  gl_FragColor = vec4(uColor, uOpacity * edge * distFade);
}
