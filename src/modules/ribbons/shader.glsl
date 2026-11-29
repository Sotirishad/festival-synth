#version 300 es
precision highp float;

// Ribbons: pick a window of brightness (center / span), stretch it into a fresh 0→1 ramp,
// and output that ramp, its key, or its 3 digital bits (D0–D2, optionally as RGB colour).

in vec2 vUv;
out vec4 fragColor;

#include "osc"
#include "mix"

uniform sampler2D uIn;
uniform vec2 uResolution;
uniform Osc uOscA;
uniform Osc uOscB;
uniform float uFmA, uFmB;
uniform int uSyncA, uSyncB;
uniform int uOutput;      // 0 ramp up, 1 ramp down, 2 key, 3 D0, 4 D1, 5 D2, 6 bits → RGB
uniform int uBitOrder;    // 0 rgb 1 rbg 2 grb 3 gbr 4 brg 5 bgr
uniform float uCenter, uSpan, uRepeat, uSoftness;
uniform int uOutside;     // 0 black, 1 original, 2 white
uniform int uEnable;      // 0 always, 1 osc A, 2 osc B
uniform float uEnableInvert, uInvert, uLevel;
uniform int uMixMode;
uniform float uMixAmount;

const vec3 LUMA = vec3(0.299, 0.587, 0.114);

// Square wave that is high in the second half of each period, with 1-pixel soft edges.
float bitWave(float x, float period, float fw) {
  float p = fract(x / period);
  float h = 0.5 * fw / period;
  float low = smoothstep(-h, h, p) - smoothstep(0.5 - h, 0.5 + h, p) + smoothstep(1.0 - h, 1.0 + h, p);
  return 1.0 - low;
}

vec3 orderBits(vec3 b) {
  if (uBitOrder == 1) return b.xzy;
  if (uBitOrder == 2) return b.yxz;
  if (uBitOrder == 3) return b.yzx;
  if (uBitOrder == 4) return b.zxy;
  if (uBitOrder == 5) return b.zyx;
  return b;
}

void main() {
  vec3 inCol = texture(uIn, vUv).rgb;
  float aspect = uResolution.x / uResolution.y;
  float v = dot(inCol, LUMA);

  // Position inside the window: 0 at its dark edge, 1 at its bright edge.
  float t = (v - (uCenter - 0.5 * uSpan)) / max(uSpan, 1e-5);
  float fw = max(fwidth(t), 1e-5);
  float e = max(0.5 * uSoftness, fw);
  // Soft edge sits just outside the window, so values exactly at its ends (e.g. pure black) count as inside.
  float inside = smoothstep(-2.0 * e, 0.0, t) * (1.0 - smoothstep(1.0, 1.0 + 2.0 * e, t));

  float tc = clamp(t, 0.0, 1.0) * uRepeat;  // the ribbon, repeated
  float ramp = tc >= uRepeat ? 1.0 : fract(tc);
  float x8 = tc * 8.0;                       // 8 levels per repeat → 3 bits
  float fw8 = max(fwidth(x8), 1e-5);
  vec3 bits = vec3(bitWave(x8, 2.0, fw8), bitWave(x8, 4.0, fw8), bitWave(x8, 8.0, fw8));

  vec3 o;
  if (uOutput == 0) o = vec3(ramp);
  else if (uOutput == 1) o = vec3(1.0 - ramp);
  else if (uOutput == 2) o = vec3(1.0);
  else if (uOutput == 3) o = vec3(bits.x);
  else if (uOutput == 4) o = vec3(bits.y);
  else if (uOutput == 5) o = vec3(bits.z);
  else o = orderBits(bits);
  o = mix(o, 1.0 - o, uInvert) * uLevel;

  // Enable (EN / EN̄): only work where an oscillator's wave is high.
  float en = 1.0;
  if (uEnable != 0) {
    float w = uEnable == 1 ? oscFull(uOscA, uOscB, uFmA, uSyncA, vUv, aspect)
                           : oscFull(uOscB, uOscA, uFmB, uSyncB, vUv, aspect);
    float ew = max(fwidth(w), 1e-4);
    en = smoothstep(0.5 - ew, 0.5 + ew, w);
  }
  en = mix(en, 1.0 - en, uEnableInvert);

  vec3 outsideCol = uOutside == 1 ? inCol : vec3(uOutside == 2 ? 1.0 : 0.0);
  vec3 r = mix(outsideCol, clamp(o, 0.0, 1.0), inside * en);
  fragColor = vec4(mixWith(inCol, r, uMixMode, uMixAmount), 1.0);
}
