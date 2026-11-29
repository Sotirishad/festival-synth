#version 300 es
precision highp float;

// Real mode: analog artefacts. Everything is measured in frame fractions and video lines,
// so the look stays the same at any render size.

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uIn;
uniform vec2 uResolution;
uniform float uAmount;
uniform float uLines, uScanlines;
uniform float uSmear, uRing, uRingSpacing, uRingDecay;
uniform float uChromaShift, uChromaBleed;
uniform float uJitter, uJitterSeed, uFlag, uHShift, uRollPos;
uniform float uNoise, uNoiseSeed, uStreaks;

const float TAU = 6.28318530718;
const vec3 LUMA = vec3(0.299, 0.587, 0.114);

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float gy; // sample row (texture space), set in main

// Input image at horizontal position x; black outside the frame (like blanking).
vec3 src(float x) {
  if (x < 0.0 || x > 1.0) return vec3(0.0);
  return texture(uIn, vec2(x, gy)).rgb;
}
float luma(float x) { return dot(src(x), LUMA); }
// Slightly softened brightness, so ringing echoes taper like real overshoot instead of hard copies.
float softLuma(float x, float sp) { return 0.5 * (luma(x) + luma(x - sp * 0.5)); }

void main() {
  float A = uAmount;

  // --- Sync: vertical roll, line number, sideways displacement ---
  float yTop = fract((1.0 - vUv.y) + uRollPos); // 0 = top of frame
  gy = 1.0 - yTop;
  float line = floor(yTop * uLines);

  float dx = uHShift * A;
  dx += (hash(vec2(line, uJitterSeed)) - 0.5) * uJitter * A * 0.04;          // per-line jitter
  dx += uFlag * A * 0.2 * exp(-yTop * 14.0);                                  // flagging at top
  float x = vUv.x - dx;

  // --- Smear: blur trailing to the right ---
  float smearLen = uSmear * A * 0.06;
  vec3 col = vec3(0.0);
  float wsum = 0.0;
  float dither = hash(vUv * uResolution + 0.5); // per-pixel offset hides the steps between taps
  for (int k = 0; k < 8; k++) {
    float f = (float(k) + dither) / 8.0;
    float w = exp(-f * 4.0);
    col += src(x - smearLen * f) * w;
    wsum += w;
  }
  col /= wsum;

  // --- Colour: shift red/blue apart, bleed chroma wider than brightness ---
  float cs = uChromaShift * A * 0.02;
  col.r = mix(col.r, src(x - cs).r, step(1e-6, cs));
  col.b = mix(col.b, src(x + cs).b, step(1e-6, cs));
  float Y = dot(col, LUMA);
  vec3 C = col - Y;
  float bleedLen = uChromaBleed * A * 0.04;
  vec3 Cb = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    vec3 s = src(x - bleedLen * float(k) / 3.0);
    Cb += s - dot(s, LUMA);
  }
  C = mix(C, Cb / 4.0, clamp(uChromaBleed * A, 0.0, 1.0));

  // --- Ringing: every edge throws decaying, alternating echoes to the right ---
  float sp = uRingSpacing;
  float ringSum = 0.0;
  float prev = softLuma(x - sp, sp);
  float decay = 1.0;
  for (int k = 1; k <= 6; k++) {
    float next = softLuma(x - sp * float(k + 1), sp);
    decay *= uRingDecay;
    ringSum += (k % 2 == 1 ? -1.0 : 1.0) * decay * (prev - next);
    prev = next;
  }
  Y += ringSum * uRing * A;

  col = vec3(Y) + C;

  // --- Scanlines ---
  col *= 1.0 - clamp(uScanlines * A, 0.0, 1.0) * (0.5 - 0.5 * cos(TAU * yTop * uLines));

  // --- Noise: grain + dropout streaks ---
  col += (hash(vUv * uResolution + uNoiseSeed) - 0.5) * uNoise * A;
  float rs = hash(vec2(line, uNoiseSeed + 11.0));
  if (rs > 1.0 - uStreaks * A * 0.08) {
    float start = hash(vec2(line, uNoiseSeed + 5.0));
    float len = 0.02 + 0.25 * hash(vec2(line, uNoiseSeed + 9.0));
    float d = (vUv.x - start) / len;
    col += smoothstep(0.0, 0.1, d) * smoothstep(1.0, 0.6, d) * 0.8;
  }

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
