precision highp float;

varying vec3 vDir;

uniform float uTime;
uniform float uSkyPulse;
uniform vec3 uMoonDir;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * noise2(p);
    p = p * 2.04 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return s;
}

float shootingStar(vec2 uv, float t, float period, float phase, vec2 startPt, vec2 dir) {
  float cyc = mod(t + phase, period);
  float life = cyc / 1.35;
  if (life > 1.0) return 0.0;
  vec2 head = startPt + dir * life * 0.42;
  vec2 rel = uv - head;
  float along = dot(rel, -dir);
  float perp = abs(dot(rel, vec2(-dir.y, dir.x)));
  float tailLen = 0.16 * (0.4 + 0.6 * sin(life * 3.14159));
  float mask = smoothstep(tailLen, 0.0, along) * step(0.0, along);
  float beam = smoothstep(0.0045, 0.0006, perp) * mask;
  float spark = smoothstep(0.011, 0.001, length(rel));
  float env = sin(life * 3.14159);
  return (beam * 0.9 + spark * 1.8) * env;
}

void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.2, 1.0);
  float hPos = max(d.y, 0.0);
  vec3 moonDir = normalize(uMoonDir);
  float moonAlign = max(dot(d, moonDir), 0.0);
  float moonHoriz = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(moonDir.x, 0.0, moonDir.z))), 0.0);

  // Serene Ori x Fe twilight sapphire -> indigo -> amethyst/cyan-pearl horizon
  vec3 zenithCol = vec3(0.014, 0.018, 0.072);
  vec3 midSkyCol = vec3(0.055, 0.052, 0.195);
  vec3 horizAmethyst = vec3(0.32, 0.12, 0.44);
  vec3 horizCyan = vec3(0.11, 0.42, 0.64);
  vec3 horizCol = mix(horizAmethyst, horizCyan, pow(moonHoriz, 1.8) * 0.78);

  vec3 col = mix(horizCol, midSkyCol, smoothstep(0.0, 0.30, hPos));
  col = mix(col, zenithCol, smoothstep(0.22, 0.76, hPos));

  // Lively, visibly dancing multi-curtain Nordic Aurora Borealis (Ori cyan-pearl + jade + violet)
  if (d.y > 0.03) {
    vec2 aUv = vec2(d.x / (d.y + 0.40), d.z / (d.y + 0.40));
    float w1 = fbm(aUv * 1.35 + vec2(uTime * 0.14, -uTime * 0.09));
    float w2 = fbm(aUv * 2.4 - vec2(uTime * 0.11, uTime * 0.08));
    // Sweeping horizontal curtain ripples + fast vertical shimmering light-ray waves
    float waveA = sin(aUv.x * 2.5 + w1 * 5.2 + uTime * 0.58) * 0.65 + sin(aUv.x * 4.2 - uTime * 0.85) * 0.35;
    float waveB = sin(aUv.x * 3.6 - w2 * 4.4 - uTime * 0.46) * 0.70 + cos(aUv.x * 2.1 + uTime * 0.62) * 0.30;
    float curtainA = smoothstep(0.05, 0.92, waveA);
    float curtainB = smoothstep(0.12, 0.94, waveB);
    float shimmerA = 0.48 + 0.52 * sin(aUv.x * 13.5 - uTime * 2.3 + w2 * 7.0);
    float shimmerB = 0.50 + 0.50 * cos(aUv.x * 10.0 + uTime * 1.85 - w1 * 5.5);

    // Gently undulating curtain altitude over time
    float altA = 0.25 + 0.045 * sin(uTime * 0.42 + aUv.x * 1.2);
    float altB = 0.40 + 0.05 * cos(uTime * 0.35 - aUv.x * 0.9);
    float bandA = exp(-abs(hPos - altA) * 4.8) * smoothstep(0.04, 0.14, hPos);
    float bandB = exp(-abs(hPos - altB) * 5.2) * smoothstep(0.09, 0.22, hPos);

    vec3 aurCyan = vec3(0.14, 0.94, 1.02);
    vec3 aurJade = vec3(0.22, 0.98, 0.72);
    vec3 aurViolet = vec3(0.68, 0.24, 1.02);
    float hueShift = 0.5 + 0.5 * sin(aUv.x * 1.5 + uTime * 0.48);
    vec3 aCol1 = mix(aurCyan, aurJade, hueShift);
    vec3 aCol2 = mix(aurViolet, aurCyan, 0.5 + 0.5 * cos(aUv.x * 1.2 - uTime * 0.38));
    float breath = 0.82 + 0.28 * sin(uTime * 0.72 + aUv.x * 0.8);
    float pulse = (1.0 + uSkyPulse * 0.85) * breath;
    col += (aCol1 * curtainA * bandA * shimmerA * 0.82 + aCol2 * curtainB * bandB * shimmerB * 0.62) * pulse;
  }

  // Soft twilight horizon mist wisps
  vec2 cUv = d.xz / (hPos + 0.16) * 0.44 + vec2(uTime * 0.007, uTime * 0.003);
  float cloud = smoothstep(0.46, 0.82, fbm(cUv * 1.7));
  float cloudBand = exp(-hPos * 5.8) * smoothstep(-0.02, 0.06, hPos);
  vec3 cloudTint = mix(vec3(0.38, 0.16, 0.52), vec3(0.22, 0.68, 0.92), pow(moonHoriz, 1.9));
  col += cloudTint * cloud * cloudBand * 0.34;

  // Crisp twinkling Nordic starfield + periodic diagonal shooting stars
  if (d.y > 0.04) {
    vec2 skyPlane = vec2(atan(d.z, d.x), asin(clamp(d.y, -1.0, 1.0)));
    vec2 sUv = skyPlane * vec2(30.0, 44.0);
    vec2 cell = floor(sUv);
    vec2 f = fract(sUv) - 0.5;
    float rnd = hash21(cell);
    if (rnd > 0.94) {
      vec2 jitter = (vec2(hash21(cell + 3.1), hash21(cell + 7.7)) - 0.5) * 0.58;
      float dist = length(f - jitter);
      float twinkle = 0.62 + 0.38 * sin(uTime * (1.7 + rnd * 3.4) + rnd * 40.0);
      float star = smoothstep(0.11, 0.012, dist) * twinkle * smoothstep(0.05, 0.28, hPos);
      vec3 starCol = mix(vec3(0.68, 0.92, 1.08), vec3(0.96, 0.82, 1.05), fract(rnd * 17.3));
      col += starCol * star * 1.45;
    }

    // Two staggered shooting stars streaking across the northern sky above the Spirit Tree
    vec2 northUv = vec2(d.x, d.y);
    if (d.z < -0.25) {
      float m1 = shootingStar(northUv, uTime, 7.5, 0.42, vec2(-0.08, 0.44), normalize(vec2(-0.88, -0.32)));
      float m2 = shootingStar(northUv, uTime, 11.2, 4.6, vec2(-0.32, 0.42), normalize(vec2(0.84, -0.34)));
      col += vec3(0.88, 1.02, 1.35) * (m1 + m2) * 2.5;
    }
  }

  // Soft ethereal Spirit Moon halo behind Giant Spirit Tree
  float disk = smoothstep(0.9966, 0.9976, moonAlign);
  float innerGlow = pow(moonAlign, 42.0) * 1.05;
  float outerHalo = pow(moonAlign, 6.5) * 0.44;
  vec3 moonDiskCol = vec3(0.95, 1.02, 1.20) * 2.5;
  vec3 moonHaloCol = mix(vec3(0.36, 0.38, 0.94), vec3(0.38, 0.88, 1.12), 0.68);
  col += moonHaloCol * (outerHalo + innerGlow);
  col = mix(col, moonDiskCol, disk);

  if (h < 0.0) {
    col = mix(col, vec3(0.022, 0.024, 0.085), smoothstep(0.0, -0.18, h));
  }

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
