#version 300 es
precision highp float;

// Stairs: cut each colour channel of the incoming image into N bands.

in vec2 vUv;
out vec4 fragColor;

#include "mix"

uniform sampler2D uIn;
uniform int uMode;        // 0 steps, 1 ramps, 2 folds, 3 lines
uniform float uSteps;
uniform float uPhase;     // phase + flow, in bands
uniform float uGain, uOffset;
uniform float uSmooth, uLineWidth;
uniform float uInvert, uLevel;
uniform float uAntiAlias;   // 1 = smooth edges + fade ultra-fine bands to grey, 0 = raw moiré
uniform int uMixMode;
uniform float uMixAmount;

float stairs(float v) {
  float x = (v * uGain + uOffset) * uSteps + uPhase; // position in "bands"
  float w = mix(1e-5, max(fwidth(x), 1e-5), uAntiAlias); // bands per pixel (for smooth edges)
  float f = fract(x);
  float i = floor(x);
  float r;
  float avg = 0.5; // what ultra-fine bands average out to
  if (uMode == 0) {
    float s = max(0.5 * uSmooth, w);                  // up to half a step soft, at least 1 pixel
    r = (i + smoothstep(1.0 - s, 1.0, f)) / max(uSteps, 1e-4);
    avg = r;
  } else if (uMode == 1) {
    r = f * (1.0 - smoothstep(1.0 - w, 1.0, f));      // ramp, with a soft drop at the edge
  } else if (uMode == 2) {
    r = 1.0 - abs(2.0 * f - 1.0);                     // fold: smooth rings
  } else {
    float d = min(f, 1.0 - f);                        // distance to the nearest band edge
    float lw = 0.5 * uLineWidth;
    r = 1.0 - smoothstep(lw, lw + w, d);
    avg = uLineWidth;
  }
  // Bands thinner than a pixel → their average instead of shimmering moiré.
  return mix(r, avg, smoothstep(0.5, 1.0, w));
}

void main() {
  vec3 inCol = texture(uIn, vUv).rgb;
  vec3 o = vec3(stairs(inCol.r), stairs(inCol.g), stairs(inCol.b));
  o = mix(o, 1.0 - o, uInvert);
  o = clamp(o * uLevel, 0.0, 1.0);
  fragColor = vec4(mixWith(inCol, o, uMixMode, uMixAmount), 1.0);
}
