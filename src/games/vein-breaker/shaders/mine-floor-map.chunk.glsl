{
  vec2 xz = vVbWorld.xz;
  float gDist = length(cameraPosition - vVbWorld);
  float insideCavern = smoothstep(5.5, 7.5, xz.x) * (1.0 - smoothstep(10.5, 13.0, abs(xz.y)));

  // Layered procedural basalt & compacted mine slate grain
  float nLo = vbNoise(xz * 0.28 + 3.1);
  float nMd = vbNoise(xz * 1.45 - 5.7);
  float nHi = vbNoise(xz * 6.8 + 11.3);
  float grain = nLo * 0.45 + nMd * 0.35 + nHi * 0.20;

  // Quarry concrete slab expansion grooves outside + rough cavern rock floor inside
  vec2 sj = xz / 5.0;
  vec2 sf = (0.5 - abs(fract(sj) - 0.5)) * 5.0;
  float jd = min(sf.x, sf.y) + (nMd - 0.5) * 0.08;
  float joint = (1.0 - smoothstep(0.015, 0.055, jd)) * (1.0 - insideCavern * 0.85);

  vec3 rockBase = mix(vec3(0.09, 0.10, 0.115), vec3(0.15, 0.155, 0.175), grain);
  vec3 cavernTint = mix(rockBase, vec3(0.075, 0.095, 0.125), insideCavern * 0.65);
  vec3 alb = cavernTint * (0.78 + 0.42 * nMd);
  alb = mix(alb, vec3(0.02, 0.022, 0.025), joint * 0.85);

  // Sculpted flood-puddle basin mask (storm quarry puddles + underground floodwater pools)
  float basin = nLo * 0.6 + nMd * 0.28 + nHi * 0.12;
  float floodBoost = smoothstep(8.0, 14.0, xz.x) * (1.0 - smoothstep(7.0, 11.5, abs(xz.y))) * 0.14;
  float depth = (0.52 - basin) + floodBoost + joint * 0.08;
  float puddle = smoothstep(0.0, 0.04, depth) * uWetG;
  float damp = clamp(smoothstep(-0.14, 0.02, depth) * 0.85 + 0.22 * uWetG, 0.0, 1.0);

  alb *= mix(0.95, 0.56, damp);
  alb = mix(alb, alb * 0.48 + vec3(0.005, 0.008, 0.012), puddle);
  diffuseColor.rgb *= alb;

  float rough = mix(0.76, 0.34, damp) + (nHi - 0.5) * 0.18;
  rough = mix(clamp(rough, 0.08, 0.95), 0.045, puddle);

  vec2 slope = vec2(
    vbNoise(xz * 5.5 + vec2(0.05, 0.0)) - vbNoise(xz * 5.5 - vec2(0.05, 0.0)),
    vbNoise(xz * 5.5 + vec2(0.0, 0.05)) - vbNoise(xz * 5.5 - vec2(0.0, 0.05))
  ) * mix(1.4, 0.18, puddle);

  if (puddle > 0.01) {
    float rf = (1.0 - smoothstep(10.0, 32.0, gDist)) * (1.0 - insideCavern * 0.88);
    if (rf > 0.01) {
      vec2 rip = vbRipple(xz, uTime, 0.85, 1.0) + vbRipple(xz.yx, uTime * 1.14, 0.62, 2.5).yx * 0.7;
      slope += rip * rf * 0.28 * puddle * uRain;
    }
    vec2 cavWave = vec2(sin(xz.x * 2.1 + uTime * 1.3), cos(xz.y * 2.4 - uTime * 1.1)) * 0.012;
    slope += cavWave * insideCavern * puddle;
  }

  vbRough = rough;
  vbNxz = slope;
  vbPuddle = puddle;
  vbWet = damp;
}
