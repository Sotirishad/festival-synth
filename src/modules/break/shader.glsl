#version 300 es
precision highp float;

// Break: slices slide (columns up/down, rows sideways, or both), then the picture breaks into blocks.
// Sizes are fractions of the frame, so it looks the same at any export size.
// At pixelate = 0 and slice = 0 the picture passes through unchanged.

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uIn;
uniform vec2 uResolution;
uniform float uPixelate, uSlice, uSlices, uSeed;
uniform int uSliceDir; // 0 vertical, 1 horizontal, 2 both

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 uv = vUv;
  if (uSlice > 0.0 && uSliceDir != 1) { // columns slide up / down
    float col = floor(uv.x * uSlices);
    uv.y = fract(uv.y + (hash(vec2(col, uSeed)) - 0.5) * uSlice);
  }
  if (uSlice > 0.0 && uSliceDir != 0) { // rows slide sideways (own dice, so they don't copy the columns)
    float row = floor(uv.y * uSlices);
    uv.x = fract(uv.x + (hash(vec2(uSeed + 503.0, row)) - 0.5) * uSlice);
  }
  if (uPixelate > 0.0) {
    float block = mix(0.003, 0.25, uPixelate * uPixelate); // block height as a fraction of the frame
    vec2 cell = vec2(block * uResolution.y / uResolution.x, block);
    uv = (floor(uv / cell) + 0.5) * cell;
  }
  fragColor = vec4(texture(uIn, uv).rgb, 1.0);
}
