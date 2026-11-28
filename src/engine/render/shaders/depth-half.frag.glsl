/*__COMMON__*/
uniform sampler2D tDepth; uniform float uNear, uFar;
void main(){
  ivec2 p = min(ivec2(gl_FragCoord.xy) * 2, textureSize(tDepth, 0) - 1);
  float d = texelFetch(tDepth, p, 0).r;
  float z = d < /*__DEPTH_THRESHOLD_COPY__*/ ? 0.01 : (uNear * uFar) / (uFar - d * (uFar - uNear));
  gl_FragColor = vec4(z, 0.0, 0.0, 1.0);
}