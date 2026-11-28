{
  vec3 gV = normalize(cameraPosition - vVbWorld);
  vec4 rc = uReflMatrix * vec4(vVbWorld.x, 0.0, vVbWorld.z, 1.0);
  vec2 ruv = rc.xy / max(rc.w, 1e-4);
  vec2 gf = normalize(-gV.xz + vec2(1e-5));
  vec2 gs = vec2(-gf.y, gf.x);
  float sinE = clamp(gV.y, 0.03, 1.0);
  float dk = (vbPuddle + vbWet * 0.12 + 0.025) / (1.0 + length(cameraPosition - vVbWorld) * 0.07);
  vec2 tilt = clamp(vec2(dot(vbNxz, gs) * sinE, dot(vbNxz, gf)) * dk, vec2(-0.12), vec2(0.12));
  ruv += tilt * uReflScale;
  float r = material.roughness;
  float lod = mix(clamp(2.8 + r * 6.0, 1.8, 7.0), clamp(r * 9.0, 0.0, 5.5) + 0.7, vbPuddle) + uReflLod;
  vec2 lo = vec2(0.002), hi = vec2(0.998);
  vec2 st = vec2(0.0, r * 0.08 + (1.0 - vbPuddle) * 0.04);
  vec3 pr = textureLod(uRefl, clamp(ruv, lo, hi), lod).rgb * 0.5
          + textureLod(uRefl, clamp(ruv + st, lo, hi), lod + 0.6).rgb * 0.25
          + textureLod(uRefl, clamp(ruv - st * 0.6, lo, hi), lod + 0.6).rgb * 0.25;
  pr = min(pr, vec3(42.0));
  float pw = max(vbPuddle, vbWet * 0.45) * (1.0 - smoothstep(0.65, 0.92, r)) * uReflOn;
  radiance = mix(radiance, pr, pw);
}
