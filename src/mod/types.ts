// Mod matrix data (state.mod). Plain JSON, so routes are saved with presets.

import type { AudioSignals } from '../audio/signals';

/** What a route can listen to: sound signals (0–1) or one of the 4 LFOs (0–1, or −1…+1 when bipolar). */
export type AudioSource = keyof Pick<AudioSignals, 'lows' | 'mids' | 'highs' | 'level' | 'pitch' | 'beat'>;
export type LfoSource = 'lfo1' | 'lfo2' | 'lfo3' | 'lfo4';
export type ModSource = AudioSource | LfoSource;
export const AUDIO_SOURCES: AudioSource[] = ['lows', 'mids', 'highs', 'level', 'pitch', 'beat'];
export const LFO_SOURCES: LfoSource[] = ['lfo1', 'lfo2', 'lfo3', 'lfo4'];
export const MOD_SOURCES: ModSource[] = [...AUDIO_SOURCES, ...LFO_SOURCES];
export const isLfoSource = (s: string): s is LfoSource => (LFO_SOURCES as string[]).includes(s);
export const sourceLabel = (s: ModSource) => (isLfoSource(s) ? `LFO ${s.slice(3)}` : s);

/** Current value of every source this frame. */
export type ModSources = Record<ModSource, number>;

/** Combine the audio signals and the LFO outputs into one record. */
export function buildSources(sig: AudioSignals, lfoValues: number[]): ModSources {
  return {
    lows: sig.lows, mids: sig.mids, highs: sig.highs, level: sig.level, pitch: sig.pitch, beat: sig.beat,
    lfo1: lfoValues[0] ?? 0, lfo2: lfoValues[1] ?? 0, lfo3: lfoValues[2] ?? 0, lfo4: lfoValues[3] ?? 0,
  };
}

/** soft = reacts strongly to quiet sounds · linear · hard = only loud parts really move it */
export type ModCurve = 'soft' | 'linear' | 'hard';

export interface ModRoute {
  id: string;
  enabled: boolean;
  source: ModSource;
  /** Target slider path, e.g. 'shapeA.scale' (module id + parameter). */
  target: string;
  /** −1 … 1 of the slider's full range (negative = opposite direction). */
  amount: number;
  /** Ignore the signal below this; above it is rescaled to 0–1. */
  threshold: number;
  curve: ModCurve;
  /** Extra glide in milliseconds. */
  smoothing: number;
}

export interface ModSettings {
  /** Scales every route together (0 = off, 2 = double, 4 = max). */
  master: number;
  routes: ModRoute[];
}

export const modDefaults = (): ModSettings => ({ master: 1, routes: [] });

export const newRouteId = () => `r${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

export const makeRoute = (over: Partial<ModRoute> = {}): ModRoute => ({
  id: newRouteId(),
  enabled: true,
  source: 'lows',
  target: 'shapeA.scale',
  amount: 0.3,
  threshold: 0,
  curve: 'linear',
  smoothing: 0,
  ...over,
});
