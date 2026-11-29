#version 300 es
precision highp float;

// Color mix: palette gradient map, rainbow, or RGB matrix — then hue / saturation / contrast / brightness.

in vec2 vUv;
out vec4 fragColor;

#include "mix"

uniform sampler2D uIn;
uniform int uMode;            // 0 palette, 1 rainbow, 2 matrix
uniform vec3 uColors[5];
uniform int uCount;           // 2..5
uniform int uHard;            // 1 = flat colour bands
uniform float uRepeat, uShift;
uniform float uKeepBrightness;
uniform mat3 uMatrix;
uniform float uHue;           // radians
uniform float uSat, uContrast, uBrightness;
uniform int uMixMode;
uniform float uMixAmount;

const vec3 LUMA = vec3(0.299, 0.587, 0.114);

vec3 hsv2rgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}

vec3 stop(int i) { return uColors[clamp(i, 0, uCount - 1)]; }

vec3 palette(float t) {
  // Ping-pong so repeats flow continuously (dark→light→dark…); repeat 1 + shift 0 = plain dark→light.
  float x = t * uRepeat + uShift;
  float p = 1.0 - abs(fract(x * 0.5) * 2.0 - 1.0);
  if (uHard == 1) {
    float s = p * float(uCount);
    float w = max(fwidth(s), 1e-5);
    int i = int(min(floor(s), float(uCount - 1)));
    float f = fract(s);
    // Soft 1-pixel seam towards the next band so edges don't shimmer.
    return mix(stop(i), stop(i + 1), smoothstep(1.0 - w, 1.0, f) * step(s, float(uCount) - 1e-3));
  }
  float s = p * float(uCount - 1);
  int i = int(min(floor(s), float(uCount - 2)));
  return mix(stop(i), stop(i + 1), clamp(s - float(i), 0.0, 1.0));
}

// Rotate colour around the grey axis (keeps brightness roughly the same).
vec3 hueRotate(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a);
  return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
}

void main() {
  vec3 inCol = texture(uIn, vUv).rgb;
  float t = clamp(dot(inCol, LUMA), 0.0, 1.0);

  vec3 o;
  if (uMode == 0) {
    o = palette(t);
  } else if (uMode == 1) {
    o = hsv2rgb(vec3(fract(t * uRepeat + uShift), 1.0, 1.0));
    o *= mix(1.0, t, uKeepBrightness);
  } else {
    o = uMatrix * inCol;
  }

  // Finishing
  o = hueRotate(o, uHue);
  o = mix(vec3(dot(o, LUMA)), o, uSat);
  o = (o - 0.5) * uContrast + 0.5 + uBrightness;

  fragColor = vec4(mixWith(inCol, clamp(o, 0.0, 1.0), uMixMode, uMixAmount), 1.0);
}
