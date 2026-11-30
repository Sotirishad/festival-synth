#version 300 es
precision highp float;

// Typography: colours the letter mask (red = fill, green = outline) and mixes it over the incoming picture —
// only where the letters are; everywhere else the picture passes through untouched.
// Path "follow": each column of text is lifted by the brightness of a tapped picture along the text's row.
// Break mode (break.glsl): the mask shatters before it's coloured, so pieces keep their colours.

in vec2 vUv;
out vec4 fragColor;

#include "mix"

uniform sampler2D uIn;
uniform sampler2D uMask;     // canvas: top row first
uniform sampler2D uFollow;   // the tapped picture (path = follow)
uniform float uFollowOn;
uniform float uFollowAmount; // frame-height fraction
uniform float uRowY;         // text centre row, uv (0 = bottom)
uniform vec3 uFill, uOutline;
uniform int uMode;           // 0 clean, 1 break
uniform int uMixMode;
uniform float uMixAmount;

const vec3 LUMA = vec3(0.299, 0.587, 0.114);

// The letters at this spot (red = fill, green = outline coverage), with "follow" applied.
vec2 maskAt(vec2 uv) {
  if (uFollowOn > 0.5) {
    float b = dot(texture(uFollow, vec2(uv.x, uRowY)).rgb, LUMA);
    uv.y -= (b - 0.5) * 2.0 * uFollowAmount; // bright → the text rises
  }
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec2(0.0);
  return texture(uMask, vec2(uv.x, 1.0 - uv.y)).rg;
}

#include "break"

void main() {
  vec3 inCol = texture(uIn, vUv).rgb;
  vec2 m = uMode == 1 ? breakMask(vUv) : maskAt(vUv);
  float a = max(m.r, m.g);
  // Outline on top of the fill; mask values are coverage, so edges stay anti-aliased.
  vec3 o = a > 0.0 ? (uOutline * m.g + uFill * m.r * (1.0 - m.g)) / max(a, 1e-4) : vec3(0.0);
  vec3 mixed = mixWith(inCol, clamp(o, 0.0, 1.0), uMixMode, uMixAmount);
  fragColor = vec4(mix(inCol, mixed, a), 1.0);
}
