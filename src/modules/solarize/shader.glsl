#version 300 es
precision highp float;

// Solarize (Sabattier effect): tones past a threshold reverse, like re-exposing a print while it develops.
// Mackie lines are drawn along the contour where the tones reverse (the distance to that contour is
// |brightness − turn point| / |brightness gradient|). Widths are frame fractions, so the look is the same at any size.

in vec2 vUv;
out vec4 fragColor;

#include "mix"

uniform sampler2D uIn;
uniform vec2 uResolution;
uniform float uThreshold, uAmount, uFolds, uPhase, uSoft, uPerChannel;
uniform int uLineMode;       // 0 off, 1 white halo, 2 black line, 3 colour
uniform vec3 uLineColour;
uniform float uLineWidth, uGlow, uLineStrength;
uniform int uColourMode;     // 0 mono, 1 keep, 2 duotone
uniform vec3 uShadow, uHighlight;
uniform float uContrast, uBrightness, uNegative;
uniform int uMixMode;
uniform float uMixAmount;

const vec3 LUMA = vec3(0.299, 0.587, 0.114);

float luma(vec2 uv) { return dot(texture(uIn, uv).rgb, LUMA); }

// One fold: rises 0 → 1 up to the threshold, then falls back 1 → 0.
float tri(float f, float t) { return f < t ? f / t : (1.0 - f) / (1.0 - t); }

// The reversal curve: `folds` turns across 0–1, slid by phase; softness rounds the turns (3-tap average).
float foldCurve(float x) {
  float t = clamp(uThreshold, 0.02, 0.98);
  float u = x * uFolds + uPhase;
  float s = uSoft * 0.25;
  float c = tri(fract(u), t);
  if (s > 0.0) c = (c + tri(fract(u - s), t) + tri(fract(u + s), t)) / 3.0;
  return mix(x, c, uAmount);
}

void main() {
  vec3 inCol = texture(uIn, vUv).rgb;
  float L = dot(inCol, LUMA);
  float px = 1.0 / uResolution.y; // one pixel, in frame-height units
  float aspect = uResolution.x / uResolution.y;

  // --- Tone reversal ---
  vec3 o;
  if (uPerChannel > 0.5) {
    o = vec3(foldCurve(inCol.r), foldCurve(inCol.g), foldCurve(inCol.b));
    if (uColourMode == 0) o = vec3(dot(o, LUMA));
  } else {
    float c = foldCurve(L);
    o = uColourMode == 1 ? inCol + (c - L) : vec3(c); // keep: same colours, new brightness
  }
  if (uColourMode == 2) o = mix(uShadow, uHighlight, clamp(dot(o, LUMA), 0.0, 1.0));
  o = (o - 0.5) * uContrast + 0.5 + uBrightness;
  o = mix(o, 1.0 - o, uNegative);
  o = clamp(o, 0.0, 1.0);

  // --- Mackie lines: along the contour where the tones turn (brightness = a fold point) ---
  if (uLineMode != 0 && uAmount > 0.0) {
    float r = max(uLineWidth, 1.5 * px); // gradient sampled about one line width away
    vec2 dx = vec2(r / aspect, 0.0), dy = vec2(0.0, r);
    vec2 grad = vec2(luma(vUv + dx) - luma(vUv - dx), luma(vUv + dy) - luma(vUv - dy)) / (2.0 * r);
    float t = clamp(uThreshold, 0.02, 0.98);
    // Brightness distance to the nearest turn point (fold peaks sit at (k + t − phase) / folds).
    float q = L * uFolds + uPhase - t;
    float dL = abs(q - floor(q + 0.5)) / max(uFolds, 1e-3);
    float d = dL / max(length(grad), 1e-4); // distance to the contour, frame-height units
    float half_ = 0.5 * uLineWidth;
    float core = 1.0 - smoothstep(half_ - px * 0.75, half_ + px * 0.75, d);
    float halo = uGlow * exp(-max(d - half_, 0.0) / (uLineWidth * 2.5 + px));
    float line = clamp(max(core, halo), 0.0, 1.0) * uLineStrength * min(uAmount * 2.0, 1.0);
    vec3 lc = uLineMode == 1 ? vec3(1.0) : uLineMode == 2 ? vec3(0.0) : uLineColour;
    o = mix(o, lc, clamp(line, 0.0, 1.0));
  }

  fragColor = vec4(mixWith(inCol, o, uMixMode, uMixAmount), 1.0);
}
