uniform vec3 uColor;
uniform float uOpacity;

varying float vAlpha;

void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a *= a * vAlpha * uOpacity;
  if (a < 0.002) discard;
  gl_FragColor = vec4(uColor * a, a); // premultiplied
}
