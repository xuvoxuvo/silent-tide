uniform float uTime;
varying vec3 vWorld;
varying vec2 vSlope;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec2 xz = wp.xz;
  float edgeDamp = 1.0 - smoothstep(45.0, 130.0, length(xz));

  vec3 disp = vec3(0.0);
  vec2 slope = vec2(0.0);

  // Wave 1
  {
    vec2 d = normalize(vec2(-0.88, 0.47));
    float k = 0.48;
    float a = 0.24 * edgeDamp;
    float ph = k * dot(d, xz) - 2.15 * uTime;
    disp.y += a * sin(ph);
    disp.xz += d * (a * 0.55 * cos(ph));
    slope += d * (a * k * cos(ph));
  }
  // Wave 2
  {
    vec2 d = normalize(vec2(-0.62, -0.78));
    float k = 0.85;
    float a = 0.14 * edgeDamp;
    float ph = k * dot(d, xz) - 2.85 * uTime;
    disp.y += a * sin(ph);
    disp.xz += d * (a * 0.50 * cos(ph));
    slope += d * (a * k * cos(ph));
  }
  // Wave 3
  {
    vec2 d = normalize(vec2(-0.96, -0.26));
    float k = 1.45;
    float a = 0.08 * edgeDamp;
    float ph = k * dot(d, xz) - 3.6 * uTime;
    disp.y += a * sin(ph);
    slope += d * (a * k * cos(ph));
  }
  // Wave 4 chop
  {
    vec2 d = normalize(vec2(0.45, 0.89));
    float k = 2.4;
    float a = 0.045 * edgeDamp;
    float ph = k * dot(d, xz) - 4.5 * uTime;
    disp.y += a * sin(ph);
    slope += d * (a * k * cos(ph));
  }

  wp.xyz += disp;
  vWorld = wp.xyz;
  vSlope = slope;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
