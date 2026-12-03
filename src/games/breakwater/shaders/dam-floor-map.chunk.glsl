{
  vec2 xz = vBwWorld.xz;
  float gDist = length(cameraPosition - vBwWorld);
  // Indoor Turbine Control Hall footprint: x in [-10.8, 10.8], z in [-9.8, 5.8]
  float inX = 1.0 - smoothstep(10.0, 11.2, abs(xz.x));
  float inZ = smoothstep(-10.4, -9.2, xz.y) * (1.0 - smoothstep(5.2, 6.2, xz.y));
  float insideHall = inX * inZ;

  float nLo = bwNoise(xz * 0.24 + 4.2);
  float nMd = bwNoise(xz * 1.4 - 6.1);
  float nHi = bwNoise(xz * 7.2 + 9.4);
  float grain = nLo * 0.45 + nMd * 0.35 + nHi * 0.20;

  // Heavy dam concrete expansion slabs + drainage channel near x = +/-6.2
  vec2 sj = xz / 4.5;
  vec2 sf = (0.5 - abs(fract(sj) - 0.5)) * 4.5;
  float jd = min(sf.x, sf.y) + (nMd - 0.5) * 0.06;
  float joint = 1.0 - smoothstep(0.015, 0.055, jd);

  // Subtle yellow roadway edge stripe outdoors (|x| ~ 7.2)
  float stripeMask = smoothstep(0.18, 0.05, abs(abs(xz.x) - 7.1)) * (1.0 - insideHall);
  float wear = smoothstep(0.35, 0.72, nMd);

  vec3 extConcrete = mix(vec3(0.10, 0.11, 0.125), vec3(0.18, 0.185, 0.195), grain);
  vec3 hallEpoxy = mix(vec3(0.13, 0.145, 0.16), vec3(0.19, 0.20, 0.21), grain);
  vec3 alb = mix(extConcrete, hallEpoxy, insideHall) * (0.80 + 0.38 * nMd);
  alb = mix(alb, vec3(0.025, 0.027, 0.03), joint * 0.85);
  alb = mix(alb, vec3(0.45, 0.31, 0.045), stripeMask * (1.0 - wear * 0.65) * 0.88);

  // Puddles gather outdoors along drainage dips & storm deck; indoor hall stays near-dry epoxy
  float basin = nLo * 0.58 + nMd * 0.30 + nHi * 0.12;
  float drainDip = smoothstep(1.8, 0.0, abs(abs(xz.x) - 5.2)) * 0.10;
  float depth = (0.50 - basin + drainDip + joint * 0.06) * (1.0 - insideHall * 0.92);
  float puddle = smoothstep(0.0, 0.038, depth) * uWetG * (1.0 - insideHall * 0.95);
  float damp = clamp(smoothstep(-0.15, 0.02, depth) * 0.85 + 0.28 * uWetG * (1.0 - insideHall * 0.75), 0.0, 1.0);

  alb *= mix(0.95, 0.58, damp);
  alb = mix(alb, alb * 0.45 + vec3(0.004, 0.008, 0.012), puddle);
  diffuseColor.rgb *= alb;

  float rough = mix(0.72, 0.34, damp) + (nHi - 0.5) * 0.16;
  rough = mix(clamp(rough, 0.10, 0.92), 0.042, puddle);
  rough = mix(rough, 0.26, insideHall * (1.0 - puddle));

  vec2 slope = vec2(
    bwNoise(xz * 5.8 + vec2(0.05, 0.0)) - bwNoise(xz * 5.8 - vec2(0.05, 0.0)),
    bwNoise(xz * 5.8 + vec2(0.0, 0.05)) - bwNoise(xz * 5.8 - vec2(0.0, 0.05))
  ) * mix(1.35, 0.12, max(puddle, insideHall * 0.5));

  if (puddle > 0.01) {
    float rf = (1.0 - smoothstep(10.0, 34.0, gDist)) * (1.0 - insideHall);
    if (rf > 0.01) {
      vec2 rip = bwRipple(xz, uTime, 0.82, 1.0) + bwRipple(xz.yx, uTime * 1.13, 0.60, 2.3).yx * 0.75;
      slope += rip * rf * 0.30 * puddle * uRain;
    }
  }

  bwRough = rough;
  bwNxz = slope;
  bwPuddle = puddle;
  bwWet = damp;
}
