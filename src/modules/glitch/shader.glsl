#version 300 es
precision highp float;

// Glitch: cut the frame into horizontal bands; some bands jump sideways and wrap around.

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uIn;
uniform float uChance, uBandSize, uSizeVariation, uShift, uSeed;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// Smooth 1D noise, used to make band heights uneven without bands repeating.
float noise1(float x, float seed) {
  float i = floor(x);
  float f = fract(x);
  float a = hash(vec2(i, seed));
  float b = hash(vec2(i + 1.0, seed));
  return mix(a, b, f * f * (3.0 - 2.0 * f));
}

void main() {
  float yTop = 1.0 - vUv.y;
  float by = yTop / uBandSize;
  by += uSizeVariation * 0.9 * (noise1(by * 0.5, uSeed + 17.0) - 0.5) * 2.0;
  float band = floor(by);

  float x = vUv.x;
  if (hash(vec2(band, uSeed)) < uChance) {
    x = fract(x - (hash(vec2(band, uSeed + 31.0)) - 0.5) * 2.0 * uShift);
  }
  fragColor = vec4(texture(uIn, vec2(x, vUv.y)).rgb, 1.0);
}
