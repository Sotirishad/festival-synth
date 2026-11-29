#version 300 es
precision highp float;

// Media: draws your picture into the frame (fit / fill / stretch), moved, scaled, rotated and mirrored,
// then colour-adjusted and mixed over the incoming picture. Sizes are frame fractions, so the
// picture sits in the same place at any render size.

in vec2 vUv;
out vec4 fragColor;

#include "mix"

uniform sampler2D uIn;
uniform sampler2D uTex;
uniform int uHasTex;
uniform float uAspect;       // frame width / height
uniform vec2 uBox;           // picture box in frame-height units
uniform vec2 uPos;           // centre offset, frame fractions
uniform float uScale, uAngle;
uniform vec2 uMirror;        // -1 = mirrored
uniform int uOutside;        // 0 black, 1 repeat, 2 mirror, 3 transparent
uniform float uBrightness, uContrast, uSat, uHue, uMono, uInvert, uUseAlpha, uLevel;
uniform int uMixMode;
uniform float uMixAmount;

const vec3 LUMA = vec3(0.299, 0.587, 0.114);

vec3 hueRotate(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a);
  return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
}

void main() {
  vec3 inCol = texture(uIn, vUv).rgb;
  if (uHasTex == 0) { fragColor = vec4(inCol, 1.0); return; }

  // Frame point in height units, centred, then undo position / rotation / scale / mirror.
  vec2 q = vec2((vUv.x - 0.5 - uPos.x) * uAspect, vUv.y - 0.5 - uPos.y);
  float c = cos(uAngle), s = sin(uAngle);
  q = mat2(c, -s, s, c) * q;
  q = q / uScale * uMirror;
  vec2 uv = q / uBox + 0.5; // 0–1 inside the picture

  // Outside the picture: wrap (repeat / mirror) or mark as outside.
  bool inside = all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)));
  vec2 w = uv;
  if (uOutside == 1) w = fract(uv);
  else if (uOutside == 2) w = 1.0 - abs(mod(uv, 2.0) - 1.0);
  else w = clamp(uv, 0.0, 1.0);
  // Gradients from the unwrapped position, so tiling seams don't pick a blurry mip level.
  // Texture rows are stored top-first, so flip v.
  vec2 g = vec2(1.0, -1.0);
  vec4 t = textureGrad(uTex, vec2(w.x, 1.0 - w.y), dFdx(uv) * g, dFdy(uv) * g);

  float a = uUseAlpha > 0.5 ? t.a : 1.0;
  vec3 o = t.rgb;
  if (!inside && uOutside == 0) { o = vec3(0.0); a = 1.0; }
  if (!inside && uOutside == 3) a = 0.0;

  // Colour: hue → saturation / mono → contrast → brightness → invert → level.
  o = hueRotate(o, uHue);
  o = mix(vec3(dot(o, LUMA)), o, uSat * (1.0 - uMono));
  o = (o - 0.5) * uContrast + 0.5 + uBrightness;
  o = mix(o, 1.0 - o, uInvert);
  o = clamp(o * uLevel, 0.0, 1.0);

  vec3 mixed = mixWith(inCol, o, uMixMode, uMixAmount);
  fragColor = vec4(mix(inCol, mixed, a), 1.0);
}
