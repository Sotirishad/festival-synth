// Typography Break mode: the letter mask breaks (included by shader.glsl after maskAt()).
// pixel    = square cells; a broken cell shows the letters from a shifted spot, as a solid pixel, or nothing.
// scanline = thin rows; a broken row slides sideways, rows get cut gaps.
// video    = a tapped picture warps the letters (brightness / colour as a displacement map) and / or masks them.
// slice    = bands (sideways or up–down) jump or vanish; each broken band gets its own RGB split.
// Sizes are frame-height fractions, so the look is the same at any export size.
// Each piece rolls its own dice from (piece, seed): "broken" if roll < amount, so amount 0 = untouched.

uniform vec2 uResolution;
uniform int uBreakStyle;       // 0 pixel, 1 scanline, 2 video, 3 slice
uniform float uBreakAmount, uPieceSize, uScatter, uDropout, uPixelate, uGaps, uSeed;
uniform int uScatterDir;       // 0 both, 1 sideways, 2 up-down
uniform sampler2D uVideo;      // video displacement: the tapped picture
uniform float uVideoOn;        // 0 = that picture is off / later in the patch
uniform int uVideoMode;        // 0 warp, 1 mask, 2 both
uniform float uMaskThreshold, uMaskInvert;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
// Die number k for piece id (independent numbers per piece, per seed).
float roll(vec2 id, float k) { return hash(id + vec2(uSeed * 17.13 + k * 31.7, uSeed * 7.91 - k * 13.3)); }

float aspectRatio() { return uResolution.x / uResolution.y; }
float pieceSize() { return max(uPieceSize, 1.0 / uResolution.y); } // never smaller than a pixel
float reach() { return uScatter * 0.5 * uBreakAmount; }           // how far things move (frame heights)

// --- Slice bands: x = band index, y = strip (both) / orientation tag, z = 1 if the band runs up–down ---
vec3 sliceBand(vec2 uv) {
  float size = pieceSize();
  bool vert = uScatterDir == 2;
  float strip = 0.0;
  if (uScatterDir == 0) {
    strip = floor(uv.y / (size * 4.0));
    vert = roll(vec2(strip, -7.0), 6.0) < 0.5; // each wide strip picks its own direction
  }
  float idx = vert ? floor(uv.x * aspectRatio() / size) : floor(uv.y / size);
  return vec3(idx, strip + (vert ? 500.0 : 0.0), vert ? 1.0 : 0.0);
}

vec2 sliceBreak(vec2 uv) {
  vec3 b = sliceBand(uv);
  if (roll(b.xy, 0.0) >= uBreakAmount) return maskAt(uv);
  if (roll(b.xy, 4.0) < uDropout) return vec2(0.0);
  float s = (roll(b.xy, 1.0) * 2.0 - 1.0) * reach();
  return maskAt(uv - (b.z > 0.5 ? vec2(0.0, s) : vec2(s / aspectRatio(), 0.0)));
}

vec2 videoBreak(vec2 uv) {
  if (uVideoOn < 0.5) return maskAt(uv);
  float aspect = aspectRatio();
  vec2 src = uv;
  if (uVideoMode != 1) {
    vec2 at = uv;
    if (uPixelate > 0.0) { // blocky warp: the picture is read once per cell
      vec2 cell = vec2(pieceSize() / aspect, pieceSize());
      vec2 id = floor(uv / cell);
      if (roll(id, 3.0) < uPixelate) at = (id + 0.5) * cell;
    }
    vec3 c = texture(uVideo, at).rgb;
    float L = dot(c, LUMA);
    vec2 d = uScatterDir == 0 ? (c.rg - 0.5) * 2.0          // red → sideways, green → up–down
           : uScatterDir == 1 ? vec2((L - 0.5) * 2.0, 0.0)  // bright → right, dark → left
           : vec2(0.0, (L - 0.5) * 2.0);                    // bright → up, dark → down
    src = uv - d * reach() * vec2(1.0 / aspect, 1.0);
  }
  vec2 m = maskAt(src);
  if (uVideoMode != 0) {
    float L = dot(texture(uVideo, uv).rgb, LUMA);
    float k = smoothstep(uMaskThreshold - 0.05, uMaskThreshold + 0.05, L);
    if (uMaskInvert > 0.5) k = 1.0 - k;
    m *= mix(1.0, k, uBreakAmount);
  }
  return m;
}

vec2 breakMask(vec2 uv) {
  if (uBreakStyle == 2) return videoBreak(uv);
  if (uBreakStyle == 3) return sliceBreak(uv);
  float aspect = aspectRatio();
  float size = pieceSize();

  if (uBreakStyle == 1) {
    // --- Scanline shatter ---
    float row = floor(uv.y / size);
    if (fract(uv.y / size) < uGaps * uBreakAmount * 0.9) return vec2(0.0); // gap under each line
    vec2 id = vec2(0.0, row);
    if (roll(id, 0.0) >= uBreakAmount) return maskAt(uv);
    if (roll(id, 4.0) < uDropout) return vec2(0.0);
    vec2 src = uv - vec2((roll(id, 1.0) * 2.0 - 1.0) * reach() / aspect, 0.0);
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
  vec2 off = d * reach() * vec2(1.0 / aspect, 1.0);
  vec2 src = uv - off;
  if (roll(id, 3.0) < uPixelate) src = (id + 0.5) * cell - off; // one flat value for the whole cell
  return maskAt(src);
}

// RGB split direction and strength here (frame-height units per 1.0 of the slider's 5 %).
// Slice: only broken bands split, each by its own amount, along the band. Other styles: everywhere.
vec2 splitDir(vec2 uv) {
  if (uBreakStyle == 3) {
    vec3 b = sliceBand(uv);
    if (roll(b.xy, 0.0) >= uBreakAmount) return vec2(0.0);
    float f = 0.3 + 0.7 * roll(b.xy, 5.0);
    return b.z > 0.5 ? vec2(0.0, f) : vec2(f, 0.0);
  }
  return uScatterDir == 2 ? vec2(0.0, 1.0) : vec2(1.0, 0.0);
}
