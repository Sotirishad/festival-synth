// The shared audio signals, updated once per frame. This is the ONLY thing the rest of the synth
// (the mod matrix, Phase 2 · Task 2) reads from audio. All main values are 0–1.

export interface AudioSignals {
  lows: number;
  mids: number;
  highs: number;
  /** Overall loudness, 0 = −60 dB or quieter, 1 = 0 dB. */
  level: number;
  /** Dominant frequency on a log scale: 0 = 20 Hz, 0.5 ≈ 630 Hz, 1 = 20 kHz. */
  pitch: number;
  /** 1 on a detected beat, then falls back to 0 over ~150 ms. */
  beat: number;
  // For display
  db: number;
  hz: number;
  bpm: number;
  /** Increases by 1 on every detected beat (Task 4 triggers will use it). */
  beatCount: number;
  /** Latest spectrum in dB per bin (for the meters), or null when there's no audio. */
  spectrum: Float32Array | null;
  sampleRate: number;
}

export const signals: AudioSignals = {
  lows: 0, mids: 0, highs: 0, level: 0, pitch: 0, beat: 0,
  db: -Infinity, hz: 0, bpm: 0, beatCount: 0,
  spectrum: null,
  sampleRate: 48000,
};
