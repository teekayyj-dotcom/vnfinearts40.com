// Gold dust: a few hundred soft points drifting slowly upwards through a box around the
// key visual. Positions are stored normalised (-1..1) and scaled by uBounds, so a resize
// only updates a uniform.

attribute vec3 aSeed; // x: speed, y: phase, z: size

uniform float uTime;
uniform float uReveal;
uniform float uPixelRatio;
uniform float uSize;
uniform vec3 uBounds; // half extents in world units
uniform vec2 uParallax; // smoothed pointer, -1..1

varying float vAlpha;

void main() {
  vec3 p = position * uBounds;

  float rise = uTime * (0.025 + aSeed.x * 0.05);
  p.y = mod(p.y + uBounds.y + rise, 2.0 * uBounds.y) - uBounds.y;
  p.x += sin(uTime * 0.12 + aSeed.y * 6.2831) * 0.12;
  p.z += cos(uTime * 0.09 + aSeed.y * 4.0) * 0.08;

  // Nearer specks move more with the pointer than distant ones.
  p.xy += uParallax * (p.z + uBounds.z) * 0.05;

  vec4 viewPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * viewPosition;
  gl_PointSize = uSize * (0.35 + aSeed.z * 0.65) * uPixelRatio / -viewPosition.z;

  float edgeY = smoothstep(uBounds.y, uBounds.y * 0.55, abs(p.y));
  float edgeX = smoothstep(uBounds.x, uBounds.x * 0.75, abs(p.x));
  float twinkle = 0.55 + 0.45 * sin(uTime * (0.4 + aSeed.x * 0.5) + aSeed.y * 31.0);
  vAlpha = edgeX * edgeY * twinkle * uReveal;
}
