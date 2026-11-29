#version 300 es
precision highp float;

// Shape: builds a horizontal (H) and vertical (V) signal — from its own position or from an
// oscillator — folds and curves each one, then combines them into a shape (like the DSG3).

in vec2 vUv;
out vec4 fragColor;

#include "osc"
#include "mix"

uniform sampler2D uIn;
uniform vec2 uResolution;
// Oscillators the axes can listen to (with their own FM / sync, read from settings).
uniform Osc uOscA;
uniform Osc uOscB;
uniform float uFmA, uFmB;     // FM from partner (0 = off)
uniform int uSyncA, uSyncB;
uniform int uHSource, uVSource; // 0 built-in, 1 osc A, 2 osc B
uniform float uFoldH, uFoldV, uCurveH, uCurveV;
uniform int uShape;            // 0 diamond 1 square 2 cross 3 x-lines 4 circle 5 star
uniform vec2 uPos;             // centre offset, frame fractions
uniform vec2 uSize;            // frame heights
uniform float uRepeat;
uniform float uAngle;          // radians (rotation + spin)
uniform int uFill;             // 0 gradient, 1 solid
uniform float uThreshold, uSoftness;
uniform float uInvert, uLevel, uOffset;
uniform int uMixMode;
uniform float uMixAmount;

// Full oscillator value as the oscillator itself would draw it (incl. sync and partner FM).
float oscFull(Osc self, Osc partner, float fm, int sync, float aspect) {
  float ph;
  if (sync == 1 && partner.freq > 1e-4) {
    ph = fract(oscPhase(partner, vUv, aspect)) * (self.freq / partner.freq) + self.phase;
  } else {
    ph = oscPhase(self, vUv, aspect);
  }
  if (fm != 0.0) {
    float pph = oscPhase(partner, vUv, aspect);
    ph += fm * (oscWave(partner, pph, oscAaWidth(pph, 1.0), 1.0) - 0.5);
  }
  return oscWave(self, ph, oscAaWidth(ph, 1.0), 1.0);
}

// Built-in axis: 1 at the shape's centre line, 0 at its edge, and keeps falling below 0 outside
// (so a single shape doesn't leak lines along its axes). Tiled when repeat > 1.
float builtinAxis(float c, float size) {
  float u = c / max(size, 1e-4);
  if (uRepeat > 1.0) u = (fract(u * uRepeat + 0.5) - 0.5);
  return 1.0 - 2.0 * abs(u);
}

float axis(int source, float c, float size, float aspect) {
  if (source == 1) return oscFull(uOscA, uOscB, uFmA, uSyncA, aspect);
  if (source == 2) return oscFull(uOscB, uOscA, uFmB, uSyncB, aspect);
  return builtinAxis(c, size);
}

// ▲ → M → many folds, then convex / concave curve. Values below 0 (outside a built-in shape) pass through.
float shapeAxis(float t, float fold, float curve) {
  if (t < 0.0) return t;
  t = 1.0 - abs(fract(min(t, 1.0) * fold * 0.5) * 2.0 - 1.0);
  return pow(clamp(t, 0.0, 1.0), exp2(-3.0 * curve));
}

void main() {
  vec3 inCol = texture(uIn, vUv).rgb;
  float aspect = uResolution.x / uResolution.y;

  // Shape space: centred, square pixels, moved and rotated.
  vec2 p = vUv - 0.5 - uPos;
  p.x *= aspect;
  float c = cos(uAngle), s = sin(uAngle);
  p = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);

  float H = shapeAxis(axis(uHSource, p.x, uSize.x, aspect), uFoldH, uCurveH);
  float V = shapeAxis(axis(uVSource, p.y, uSize.y, aspect), uFoldV, uCurveV);

  float d;
  if (uShape == 0) d = 0.5 * (H + V);                                          // diamond
  else if (uShape == 1) d = min(H, V);                                         // square
  else if (uShape == 2) d = min(max(H, V), 1.0 + 4.0 * min(H, V));             // cross (arms stay in the box)
  else if (uShape == 3) d = 1.0 - abs(H - V);                                  // x-lines
  else if (uShape == 4) d = 1.0 - 0.5 * length(vec2(1.0 - H, 1.0 - V));        // circle (fills its box at threshold 0.5)
  else d = 1.0 - 0.5 * (sqrt(max(1.0 - H, 0.0)) + sqrt(max(1.0 - V, 0.0)));    // 4-point star

  // Not clamped before the edge, so threshold below 0 can grow solid shapes past their box.
  float v = clamp(d, 0.0, 1.0);
  if (uFill == 1) {
    float e = max(0.5 * uSoftness, fwidth(d)); // at least 1 pixel soft, so edges never shimmer
    v = smoothstep(uThreshold - e, uThreshold + e, d);
  }
  v = mix(v, 1.0 - v, uInvert);
  v = clamp(v * uLevel + uOffset, 0.0, 1.0);

  fragColor = vec4(mixWith(inCol, vec3(v), uMixMode, uMixAmount), 1.0);
}
