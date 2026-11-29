#version 300 es
precision highp float;

// Oscillator: turns a waveform into stripes across the frame (grayscale signal, 0–1).
// Each oscillator also knows its partner's settings, so it can be bent (FM) or
// hard-synced by the partner's plain wave without an extra render pass.

in vec2 vUv;
out vec4 fragColor;

#include "osc"
#include "mix"

uniform Osc uSelf;
uniform Osc uPartner;
uniform vec2 uResolution;
uniform float uAntiAlias;  // 1 on, 0 off
uniform sampler2D uIn;     // image coming in from the chain
uniform int uFmSource;     // 0 partner, 1 input
uniform float uFm;
uniform int uSync;         // 1 = hard sync to partner
uniform int uMixMode;
uniform float uMixAmount;

const vec3 LUMA = vec3(0.299, 0.587, 0.114);

void main() {
  vec3 inCol = texture(uIn, vUv).rgb;
  float aspect = uResolution.x / uResolution.y;

  // Phase: own, or hard-synced (restarts at every partner cycle).
  float ph;
  if (uSync == 1 && uPartner.freq > 1e-4) {
    ph = fract(oscPhase(uPartner, vUv, aspect)) * (uSelf.freq / uPartner.freq) + uSelf.phase;
  } else {
    ph = oscPhase(uSelf, vUv, aspect);
  }

  // FM: bend by the partner's plain wave, or by the incoming image's brightness.
  if (uFm != 0.0) {
    float m;
    if (uFmSource == 0) {
      float pph = oscPhase(uPartner, vUv, aspect);
      m = oscWave(uPartner, pph, oscAaWidth(pph, uAntiAlias), uAntiAlias);
    } else {
      m = dot(inCol, LUMA);
    }
    ph += uFm * (m - 0.5);
  }

  vec3 o = vec3(oscWave(uSelf, ph, oscAaWidth(ph, uAntiAlias), uAntiAlias));
  fragColor = vec4(mixWith(inCol, o, uMixMode, uMixAmount), 1.0);
}
