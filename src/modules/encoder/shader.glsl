#version 300 es
precision highp float;

// Encoder: build red, green and blue from separate sources ("cables"), each with its own
// contrast (gain) and brightness (offset), then master contrast / brightness / gamma / saturation.

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uIn;
uniform sampler2D uSrcR, uSrcG, uSrcB;  // tapped pictures (only used when that channel's mode = 2)
uniform ivec3 uMode;                    // per channel: 0 incoming same colour, 1 incoming brightness, 2 tap, 3 off
uniform vec3 uContrast, uBrightness;    // per channel
uniform float uMonochrome;
uniform float uMasterContrast, uMasterBrightness, uGamma, uSaturation;

const vec3 LUMA = vec3(0.299, 0.587, 0.114);

float channel(int mode, vec3 inCol, vec3 tapCol, int ch, float gain, float offset) {
  if (mode == 3) return 0.0; // switched off
  float v = mode == 0 ? inCol[ch] : mode == 1 ? dot(inCol, LUMA) : tapCol[ch];
  return v * gain + offset;
}

void main() {
  vec3 inCol = texture(uIn, vUv).rgb;
  vec3 c = vec3(
    channel(uMode.x, inCol, texture(uSrcR, vUv).rgb, 0, uContrast.x, uBrightness.x),
    channel(uMode.y, inCol, texture(uSrcG, vUv).rgb, 1, uContrast.y, uBrightness.y),
    channel(uMode.z, inCol, texture(uSrcB, vUv).rgb, 2, uContrast.z, uBrightness.z)
  );

  c = c * uMasterContrast + uMasterBrightness;
  if (uGamma != 1.0) c = pow(max(c, 0.0), vec3(1.0 / uGamma));
  c = mix(vec3(dot(c, LUMA)), c, uSaturation);
  c = mix(c, vec3(dot(c, LUMA)), uMonochrome);

  fragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
