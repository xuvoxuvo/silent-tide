{
  vec3 gV = normalize(cameraPosition - vBwWorld);
  vec4 rc = uReflMatrix * vec4(vBwWorld.x, 0.0, vBwWorld.z, 1.0);
  vec2 ruv = rc.xy / max(rc.w, 1e-4);
  vec2 gf = normalize(-gV.xz + vec2(1e-5));
  vec2 gs = vec2(-gf.y, gf.x);
  float sinE = clamp(gV.y, 0.03, 1.0);
  float dk = (bwPuddle + bwWet * 0.12 + 0.02) / (1.0 + length(cameraPosition - vBwWorld) * 0.07);
  vec2 tilt = clamp(vec2(dot(bwNxz, gs) * sinE, dot(bwNxz, gf)) * dk, vec2(-0.12), vec2(0.12));
  ruv += tilt * uReflScale;
  float r = material.roughness;
  float lod = mix(clamp(2.6 + r * 6.0, 1.6, 7.0), clamp(r * 9.0, 0.0, 5.2) + 0.65, bwPuddle) + uReflLod;
  vec2 lo = vec2(0.002), hi = vec2(0.998);
  vec2 st = vec2(0.0, r * 0.08 + (1.0 - bwPuddle) * 0.04);
  vec3 pr = textureLod(uRefl, clamp(ruv, lo, hi), lod).rgb * 0.5
          + textureLod(uRefl, clamp(ruv + st, lo, hi), lod + 0.6).rgb * 0.25
          + textureLod(uRefl, clamp(ruv - st * 0.6, lo, hi), lod + 0.6).rgb * 0.25;
  pr = min(pr, vec3(44.0));
  float pw = max(bwPuddle, bwWet * 0.42) * (1.0 - smoothstep(0.60, 0.90, r)) * uReflOn;
  radiance = mix(radiance, pr, pw);
}
