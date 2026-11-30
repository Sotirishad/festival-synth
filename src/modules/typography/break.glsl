// Typography Break mode: the letter mask shatters into pieces (included by shader.glsl after maskAt()).
// pixel    = square cells; a broken cell shows the letters from a shifted spot, as a solid pixel, or nothing.
// scanline = thin rows; a broken row slides sideways, rows get dark gaps.
// Sizes are frame-height fractions, so the look is the same at any export size.
// Each piece rolls its own dice from (piece, seed): "broken" if roll < amount, so amount 0 = untouched.

uniform vec2 uResolution;
uniform int uBreakStyle;       // 0 pixel, 1 scanline
uniform float uBreakAmount, uPieceSize, uScatter, uDropout, uPixelate, uGaps, uSeed;
uniform int uScatterDir;       // 0 both, 1 sideways, 2 up-down

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
// Die number k for piece id (independent numbers per piece, per seed).
float roll(vec2 id, float k) { return hash(id + vec2(uSeed * 17.13 + k * 31.7, uSeed * 7.91 - k * 13.3)); }

vec2 breakMask(vec2 uv) {
  float aspect = uResolution.x / uResolution.y;
  float size = max(uPieceSize, 1.0 / uResolution.y); // never smaller than a pixel
  float reach = uScatter * 0.5 * uBreakAmount;        // how far pieces fly (frame heights)

  if (uBreakStyle == 1) {
    // --- Scanline shatter ---
    float row = floor(uv.y / size);
    if (fract(uv.y / size) < uGaps * uBreakAmount * 0.9) return vec2(0.0); // dark gap under each line
    vec2 id = vec2(0.0, row);
    if (roll(id, 0.0) >= uBreakAmount) return maskAt(uv);
    if (roll(id, 4.0) < uDropout) return vec2(0.0);
    vec2 src = uv - vec2((roll(id, 1.0) * 2.0 - 1.0) * reach / aspect, 0.0);
    if (roll(id, 3.0) < uPixelate) {
      float w = size * 4.0 / aspect; // smear along the line in long blocks
      src.x = (floor(src.x / w) + 0.5) * w;
    }
    return maskAt(src);
  }

  // --- Pixel shatter ---
  vec2 cell = vec2(size / aspect, size);
  vec2 id = floor(uv / cell);
  if (roll(id, 0.0) >= uBreakAmount) return maskAt(uv);
  if (roll(id, 4.0) < uDropout) return vec2(0.0);
  vec2 d = vec2(roll(id, 1.0), roll(id, 2.0)) * 2.0 - 1.0;
  if (uScatterDir == 1) d.y = 0.0;
  if (uScatterDir == 2) d.x = 0.0;
  vec2 off = d * reach * vec2(1.0 / aspect, 1.0);
  vec2 src = uv - off;
  if (roll(id, 3.0) < uPixelate) src = (id + 0.5) * cell - off; // one flat value for the whole cell
  return maskAt(src);
}
