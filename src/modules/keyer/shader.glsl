#version 300 es
precision highp float;

// Keyer: where the key is on, show the foreground (incoming picture); elsewhere the background.

in vec2 vUv;
out vec4 fragColor;

#include "mix"

uniform sampler2D uIn;      // foreground
uniform sampler2D uBg;      // background picture (when uBgUseTex = 1)
uniform sampler2D uKeyTex;  // key source picture (when uKeyUseTex = 1)
uniform int uBgUseTex;
uniform vec3 uBgColour;
uniform int uKeyUseTex;
uniform vec3 uKeyConst;     // key source when it's a flat colour (background = colour)
uniform int uKeyMode;       // 0 brightness, 1 red, 2 green, 3 blue, 4 colour (chroma)
uniform vec3 uKeyColour;
uniform float uThreshold, uSoftness, uInvertKey;
uniform int uView;          // 0 composite, 1 key matte
uniform int uMixMode;
uniform float uMixAmount;

const vec3 LUMA = vec3(0.299, 0.587, 0.114);

void main() {
  vec3 fg = texture(uIn, vUv).rgb;
  vec3 bg = uBgUseTex == 1 ? texture(uBg, vUv).rgb : uBgColour;
  vec3 ks = uKeyUseTex == 1 ? texture(uKeyTex, vUv).rgb : uKeyConst;

  float s;
  if (uKeyMode == 0) s = dot(ks, LUMA);
  else if (uKeyMode == 1) s = ks.r;
  else if (uKeyMode == 2) s = ks.g;
  else if (uKeyMode == 3) s = ks.b;
  else s = distance(ks, uKeyColour) / 1.7320508; // 0 = exactly the key colour

  float e = max(0.5 * uSoftness, fwidth(s)); // at least 1 pixel soft, so edges don't shimmer
  float k = smoothstep(uThreshold - e, uThreshold + e, s);
  k = mix(k, 1.0 - k, uInvertKey);

  vec3 o = uView == 1 ? vec3(k) : mix(bg, fg, k);
  fragColor = vec4(mixWith(fg, o, uMixMode, uMixAmount), 1.0);
}
