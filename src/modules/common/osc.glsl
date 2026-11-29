// Shared oscillator maths (used by the oscillators and by the shapes that read them).

struct Osc {
  int waveform;    // 0 sine, 1 triangle, 2 saw, 3 square
  int direction;   // 0 horizontal bands, 1 vertical stripes, 2 radial rings
  float freq;      // stripes across the frame (fine applied)
  float phase;     // phase + drift, in cycles
  float angle;     // radians
  float pulseWidth;
  float level;
  float offset;
};

const float OSC_TAU = 6.28318530718;

// Position along an oscillator's direction, 0..1 across the frame.
float oscPos(Osc o, vec2 uv, float aspect) {
  vec2 p = uv - 0.5;
  p.x *= aspect; // square pixels so rotation and rings stay true
  if (o.direction == 2) return length(p) * 2.0;
  float c = cos(o.angle), s = sin(o.angle);
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  return o.direction == 0 ? 0.5 - p.y : p.x / aspect + 0.5;
}

float oscPhase(Osc o, vec2 uv, float aspect) { return oscPos(o, uv, aspect) * o.freq + o.phase; }

// Edge softness: cycles per pixel when anti-alias is on, ~0 when off.
float oscAaWidth(float ph, float aa) { return mix(1e-6, max(fwidth(ph), 1e-6), aa); }

// Waveform value 0..1 at phase `ph`. `w` = cycles per pixel, `aa` = 1 anti-alias on.
float oscWave(Osc o, float ph, float w, float aa) {
  float x = fract(ph);
  float v;
  if (o.waveform == 0) {
    v = 0.5 - 0.5 * cos(OSC_TAU * ph);
  } else if (o.waveform == 1) {
    v = 1.0 - abs(2.0 * x - 1.0);
  } else if (o.waveform == 2) {
    v = x;
  } else {
    float h = 0.5 * w;
    v = smoothstep(-h, h, x) - smoothstep(o.pulseWidth - h, o.pulseWidth + h, x) + smoothstep(1.0 - h, 1.0 + h, x);
  }
  // Stripes finer than a pixel → their average grey instead of moiré (only with anti-alias on).
  float avg = o.waveform == 3 ? o.pulseWidth : 0.5;
  v = mix(v, avg, aa * smoothstep(0.5, 1.0, w));
  return clamp(v * o.level + o.offset, 0.0, 1.0);
}

// Full oscillator value as the oscillator itself draws it, including hard sync and
// FM from its partner (used by modules that read the oscillators: Shapes, Ribbons).
float oscFull(Osc self, Osc partner, float fm, int sync, vec2 uv, float aspect) {
  float ph;
  if (sync == 1 && partner.freq > 1e-4) {
    ph = fract(oscPhase(partner, uv, aspect)) * (self.freq / partner.freq) + self.phase;
  } else {
    ph = oscPhase(self, uv, aspect);
  }
  if (fm != 0.0) {
    float pph = oscPhase(partner, uv, aspect);
    ph += fm * (oscWave(partner, pph, oscAaWidth(pph, 1.0), 1.0) - 0.5);
  }
  return oscWave(self, ph, oscAaWidth(ph, 1.0), 1.0);
}
