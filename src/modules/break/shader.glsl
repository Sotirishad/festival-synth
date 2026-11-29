#version 300 es
precision highp float;

// Break: vertical slices slide up/down, then the picture breaks into blocks.
// Sizes are fractions of the frame, so it looks the same at any export size.
// At pixelate = 0 and slice = 0 the picture passes through unchanged.

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uIn;
uniform vec2 uResolution;
uniform float uPixelate, uSlice, uSlices, uSeed;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 uv = vUv;
  if (uSlice > 0.0) {
    float col = floor(uv.x * uSlices);
    uv.y = fract(uv.y + (hash(vec2(col, uSeed)) - 0.5) * uSlice);
  }
  if (uPixelate > 0.0) {
    float block = mix(0.003, 0.25, uPixelate * uPixelate); // block height as a fraction of the frame
    vec2 cell = vec2(block * uResolution.y / uResolution.x, block);
    uv = (floor(uv / cell) + 0.5) * cell;
  }
  fragColor = vec4(texture(uIn, uv).rgb, 1.0);
}
