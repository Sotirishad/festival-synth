// Turns raw Web Audio data into smooth 0–1 signals. Pure maths, no audio objects, easy to test.

import type { AudioSettings } from './settings';
import type { AudioSignals } from './signals';

const LN10 = Math.log(10);
const dbToPower = (db: number) => Math.exp((db / 10) * LN10);

/** Sum of power in [loHz, hiHz) → dB. */
export function bandDb(freqDb: Float32Array, sampleRate: number, loHz: number, hiHz: number): number {
  const binHz = sampleRate / (2 * freqDb.length);
  const a = Math.max(1, Math.floor(loHz / binHz));
  const b = Math.min(freqDb.length, Math.ceil(hiHz / binHz));
  let p = 0;
  for (let i = a; i < b; i++) if (freqDb[i] > -200) p += dbToPower(freqDb[i]);
  return p > 0 ? 10 * Math.log10(p) : -Infinity;
}

/** Root-mean-square of the waveform → dBFS (0 dB = full scale). */
export function rmsDb(time: Float32Array): number {
  let s = 0;
  for (let i = 0; i < time.length; i++) s += time[i] * time[i];
  const rms = Math.sqrt(s / Math.max(1, time.length));
  return rms > 0 ? 20 * Math.log10(rms) : -Infinity;
}

/** Strongest frequency between 40 Hz and 12 kHz (parabolic interpolation between bins), or 0 if silent. */
export function dominantHz(freqDb: Float32Array, sampleRate: number): number {
  const binHz = sampleRate / (2 * freqDb.length);
  const a = Math.max(1, Math.floor(40 / binHz));
  const b = Math.min(freqDb.length - 1, Math.ceil(12000 / binHz));
  let best = a;
  for (let i = a; i < b; i++) if (freqDb[i] > freqDb[best]) best = i;
  if (!(freqDb[best] > -75)) return 0;
  const l = freqDb[best - 1], c = freqDb[best], r = freqDb[best + 1];
  const den = l - 2 * c + r;
  const shift = Number.isFinite(den) && den !== 0 ? (0.5 * (l - r)) / den : 0;
  return (best + Math.max(-0.5, Math.min(0.5, shift))) * binHz;
}

/** dB value → 0–1 using a floor and a range. */
const norm = (db: number, floor: number, range: number) => (Number.isFinite(db) ? Math.min(1, Math.max(0, (db - floor) / range)) : 0);

/**
 * Auto-range: one band learns how loud the music is right now — its recent quiet point and loud peak
 * (both drift towards the sound over `adaptTime`), and maps the sound between them, so every hit swings
 * close to the full 0–1 for quiet and loud music alike. The window is never narrower than 12 dB (a steady
 * hum sits at ½ and doesn't turn into flicker), and anything at or under −60 dB is silence (0).
 */
function createRange() {
  let lo = NaN;
  let hi = NaN;
  return (db: number, dt: number, adaptTime: number): number => {
    if (!Number.isFinite(db) || db <= -60) {
      if (Number.isFinite(hi)) hi -= (hi + 60) * (1 - Math.exp(-dt / Math.max(0.1, adaptTime))); // forget the peak in silence
      return 0;
    }
    if (!Number.isFinite(lo)) lo = hi = db;
    const k = 1 - Math.exp(-dt / Math.max(0.1, adaptTime));
    hi = db > hi ? db : hi + (db - hi) * k; // jumps up to a new peak, slowly falls back
    lo = db < lo ? db : lo + (db - lo) * k; // drops to a new quiet point, slowly rises back
    // A window narrower than 12 dB is widened around its middle, so a steady sound sits at ½, not at 1.
    const pad = Math.max(0, 12 - (hi - lo)) / 2;
    const top = hi + pad;
    const bottom = lo - pad;
    return Math.min(1, Math.max(0, (db - bottom) / (top - bottom)));
  };
}

/** One-pole envelope: rises with `attack` ms, falls with `release` ms. */
function follow(prev: number, target: number, dt: number, attackMs: number, releaseMs: number): number {
  const tau = (target > prev ? attackMs : releaseMs) / 1000;
  const k = tau <= 0 ? 1 : 1 - Math.exp(-dt / tau);
  return prev + (target - prev) * k;
}

export function createAnalysis() {
  const lowHistory: number[] = []; // linear low-band energy, last ~1 s
  const intervals: number[] = [];
  let lastBeat = -Infinity;
  let prevLow = 0;
  let clock = 0;
  const range = { lows: createRange(), mids: createRange(), highs: createRange(), level: createRange() };

  return {
    /** Update `out` from the latest data (null = silence). dt in seconds (real time). */
    update(
      out: AudioSignals,
      freqDb: Float32Array | null,
      time: Float32Array | null,
      sampleRate: number,
      dt: number,
      s: AudioSettings,
    ) {
      clock += dt;
      out.sampleRate = sampleRate;
      out.spectrum = freqDb;
      const lowDb = freqDb ? bandDb(freqDb, sampleRate, 20, s.lowMid) : -Infinity;
      const midDb = freqDb ? bandDb(freqDb, sampleRate, s.lowMid, s.midHigh) : -Infinity;
      const highDb = freqDb ? bandDb(freqDb, sampleRate, s.midHigh, 20000) : -Infinity;
      const db = time ? rmsDb(time) : -Infinity;
      const hz = freqDb ? dominantHz(freqDb, sampleRate) : 0;

      // Band loudness → 0–1: auto-range (recent quiet point … peak) or fixed (−60 dB … 0 dB),
      // times sensitivity and the band's gain, shaped by punch, then smoothed by attack / release.
      const sens = s.sensitivity ?? 1;
      const to01 = (key: keyof typeof range, v: number, gain: number) => {
        const x = range[key](v, dt, s.adaptTime ?? 4); // always runs, so switching auto-range on is instant
        const y = Math.min(1, (s.autoRange === false ? norm(v, -60, 60) : x) * gain * sens);
        return y ** (1 + 2 * (s.punch ?? 0)); // punch: quiet parts sink towards 0, full hits stay at 1
      };
      out.lows = follow(out.lows, to01('lows', lowDb, s.lowsGain), dt, s.lowsAttack, s.lowsRelease);
      out.mids = follow(out.mids, to01('mids', midDb, s.midsGain), dt, s.midsAttack, s.midsRelease);
      out.highs = follow(out.highs, to01('highs', highDb, s.highsGain), dt, s.highsAttack, s.highsRelease);
      out.level = follow(out.level, to01('level', db, s.levelGain), dt, s.levelAttack, s.levelRelease);
      out.db = db;
      if (hz > 0) {
        out.hz = hz;
        out.pitch = Math.min(1, Math.max(0, Math.log(hz / 20) / Math.log(1000)));
      }

      // Beat: a sudden rise in low-band energy above its recent average (adaptive threshold).
      const low = Number.isFinite(lowDb) ? dbToPower(lowDb) : 0;
      lowHistory.push(low);
      if (lowHistory.length > 60) lowHistory.shift();
      const mean = lowHistory.reduce((a, b) => a + b, 0) / lowHistory.length;
      const sd = Math.sqrt(lowHistory.reduce((a, b) => a + (b - mean) ** 2, 0) / lowHistory.length);
      const k = 2.5 - 2 * s.beatSensitivity; // 2.5 (strict) … 0.5 (loose) standard deviations
      const rising = low > prevLow * 1.15;
      prevLow = low;
      if (low > 1e-7 && rising && low > mean + k * sd && clock - lastBeat > 0.2) {
        if (Number.isFinite(lastBeat)) {
          intervals.push(clock - lastBeat);
          if (intervals.length > 8) intervals.shift();
        }
        lastBeat = clock;
        out.beat = 1;
        out.beatCount++;
      } else {
        out.beat = follow(out.beat, 0, dt, 0, 150);
      }
      if (clock - lastBeat > 3) intervals.length = 0; // stopped: forget the tempo
      out.bpm = estimateBpm(intervals);
    },
  };
}

/** Median beat interval → BPM, folded into 70–180. 0 if not enough beats yet. */
function estimateBpm(intervals: number[]): number {
  if (intervals.length < 3) return 0;
  const sorted = [...intervals].sort((a, b) => a - b);
  let bpm = 60 / sorted[Math.floor(sorted.length / 2)];
  while (bpm < 70) bpm *= 2;
  while (bpm > 180) bpm /= 2;
  return bpm;
}
