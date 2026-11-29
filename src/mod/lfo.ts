// LFOs: slow repeating movement sources for the mod matrix, free-running (Hz) or locked to the beat.
// They follow the picture's clock: pause freezes them, and video export steps them frame by frame.

export type LfoShape = 'sine' | 'triangle' | 'sawUp' | 'sawDown' | 'square' | 'randomSteps' | 'smoothRandom';
export type LfoSync = 'free' | 'beat';
export type LfoDivision = '4bars' | '2bars' | '1bar' | '1/2' | '1/4' | '1/8' | '1/16';

/** How many beats one LFO cycle lasts. */
export const DIVISION_BEATS: Record<LfoDivision, number> = {
  '4bars': 16, '2bars': 8, '1bar': 4, '1/2': 2, '1/4': 1, '1/8': 0.5, '1/16': 0.25,
};

export interface LfoSettings {
  enabled: boolean;
  shape: LfoShape;
  sync: LfoSync;
  /** Free mode: cycles per second. */
  rate: number;
  /** Beat mode: length of one cycle. */
  division: LfoDivision;
  /** Shifts the wave in time (0–1 of a cycle). */
  phase: number;
  /** Square only: how long it stays high (0–1 of a cycle). */
  width: number;
  /** Off: 0 → 1. On: −1 → +1 (swings both ways around your slider value). */
  bipolar: boolean;
}

const lfo = (over: Partial<LfoSettings>): LfoSettings => ({
  enabled: true, shape: 'sine', sync: 'free', rate: 0.25, division: '1/4', phase: 0, width: 0.5, bipolar: false, ...over,
});

export const lfoDefaults = (): LfoSettings[] => [
  lfo({ shape: 'sine', rate: 0.25 }),
  lfo({ shape: 'triangle', rate: 0.5 }),
  lfo({ shape: 'square', sync: 'beat', division: '1/4' }),
  lfo({ shape: 'smoothRandom', rate: 1 }),
];

const fract = (x: number) => x - Math.floor(x);
/** Repeatable "random" value 0–1 for cycle n (same every time → exports are exact). */
const hash = (n: number, seed: number) => fract(Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453);

/** LFO value 0–1 at position x (in cycles). */
export function lfoWave(l: LfoSettings, x: number, seed: number): number {
  const p = fract(x);
  switch (l.shape) {
    case 'sine': return 0.5 - 0.5 * Math.cos(2 * Math.PI * p);
    case 'triangle': return 1 - Math.abs(2 * p - 1);
    case 'sawUp': return p;
    case 'sawDown': return 1 - p;
    case 'square': return p < l.width ? 1 : 0;
    case 'randomSteps': return hash(Math.floor(x), seed);
    case 'smoothRandom': {
      const t = p * p * (3 - 2 * p);
      return hash(Math.floor(x), seed) * (1 - t) + hash(Math.floor(x) + 1, seed) * t;
    }
  }
}

export interface LfoEngine {
  /** Current output of each LFO (0–1, or −1…+1 when bipolar). */
  readonly values: number[];
  /**
   * Advance by `dt` seconds of picture time. `bpm` = detected tempo (0 if none) and `fallbackBpm`
   * (the test-signal BPM) is used when there's no beat. `beatCount` changes on every detected beat.
   */
  update(lfos: LfoSettings[], dt: number, bpm: number, beatCount: number, fallbackBpm: number): void;
}

export function createLfoEngine(): LfoEngine {
  const cycles: number[] = [];
  const values: number[] = [];
  let lastBeat = -1;

  return {
    values,
    update(lfos, dt, bpm, beatCount, fallbackBpm) {
      const tempo = bpm > 0 ? bpm : fallbackBpm;
      const newBeat = beatCount !== lastBeat && lastBeat !== -1;
      lastBeat = beatCount;
      lfos.forEach((l, i) => {
        const beats = DIVISION_BEATS[l.division] ?? 1;
        const rate = l.sync === 'free' ? l.rate : tempo / 60 / beats;
        let c = (cycles[i] ?? 0) + dt * rate;
        // Beat sync: on every detected beat, pull halfway towards the nearest beat boundary.
        // Locks on within a few beats (even when it starts half a beat off) without big jumps.
        if (l.sync === 'beat' && newBeat && dt > 0) {
          const unit = beats >= 1 ? 1 / beats : 1; // cycles between two beat boundaries
          const snapped = Math.round(c / unit) * unit;
          c += (snapped - c) * 0.5;
        }
        cycles[i] = c;
        const v = l.enabled ? lfoWave(l, c + l.phase, i + 1) : 0;
        values[i] = l.enabled && l.bipolar ? v * 2 - 1 : v;
      });
    },
  };
}
