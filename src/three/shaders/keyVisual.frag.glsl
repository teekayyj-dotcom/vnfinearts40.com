// Key visual: the brand PNG drawn 1:1 (no colour management, premultiplied alpha),
// plus a one-off painterly light sweep on entry and a faint light that follows the pointer.
// At uReveal = 0 and uReveal = 1 the sweep contributes nothing, so the plane matches the
// static <img> exactly when it fades in and when it settles.

uniform sampler2D uMap;
uniform float uTime;
uniform float uReveal;
uniform vec2 uLightPos; // pointer, in uv space
uniform float uLight; // 0..1, fades in while the pointer moves
uniform vec3 uGold;

varying vec2 vUv;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise(p);
    p = p * 2.03 + 17.0;
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  // A soft, ragged diagonal band travels from the upper left to the lower right.
  float diagonal = (vUv.x * 0.8 + (1.0 - vUv.y) * 0.45) / 1.25;
  float sweep = mix(-0.4, 1.4, uReveal);
  float grain = fbm(vUv * vec2(3.2, 2.4) + uTime * 0.04);
  float band = smoothstep(0.24, 0.0, abs(diagonal - sweep + (grain - 0.5) * 0.22));

  // Inside the band the paint "flows": a small brush-like displacement.
  vec2 flow = vec2(fbm(vUv * 7.0 + 3.1 + uTime * 0.1), fbm(vUv * 7.0 + 9.7 - uTime * 0.1)) - 0.5;
  vec2 uv = vUv + flow * 0.022 * band;

  vec4 color = texture2D(uMap, uv); // premultiplied

  // Warm gallery light riding on the band.
  color.rgb += uGold * (band * 0.22) * color.a;

  // Faint light under the pointer.
  float halo = smoothstep(0.38, 0.0, distance(vUv * vec2(1.5, 1.0), uLightPos * vec2(1.5, 1.0)));
  color.rgb += uGold * (halo * halo * 0.07 * uLight) * color.a;

  if (color.a < 0.004) discard;
  gl_FragColor = color;
}
