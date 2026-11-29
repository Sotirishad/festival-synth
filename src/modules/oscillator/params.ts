// Oscillator parameters — web version of one channel of the LZX DWO3 Dual Osc.
import type { ModuleParams } from '../../engine/types';
import type { MixMode } from '../common/mix';

export type { MixMode };

export type Waveform = 'sine' | 'triangle' | 'saw' | 'square';
export type Direction = 'horizontal' | 'vertical' | 'radial';
export type FmSource = 'partner' | 'input';

export interface OscillatorParams extends ModuleParams {
  /** Shape of each stripe (the four DWO3 outputs). */
  waveform: Waveform;
  /** horizontal = bands stacked top→bottom, vertical = stripes left→right, radial = rings. */
  direction: Direction;
  /** Stripes across the frame (FREQ knob). 0.01–4000, log slider. */
  freq: number;
  /** Detune, ±1 = ±10 % of freq (the ±1 knob). */
  fine: number;
  /** Rotation of the stripes in degrees (not used for radial). */
  angle: number;
  /** Slides the pattern, 0–1 = one full stripe. */
  phase: number;
  /** Drift speed in stripes per second (negative = other way). Above ~30 it strobes. */
  rate: number;
  /** Square only: how much of each cycle is white. */
  pulseWidth: number;
  /** Output gain (contrast). Above 1 it overdrives and clips into hard bands. */
  level: number;
  /** Output bias (brightness). */
  offset: number;
  /** On: smooth edges, ultra-fine stripes fade to grey. Off: raw edges and moiré. */
  antiAlias: boolean;
  // Modulation (CV LIN / RST jacks)
  /** What bends this oscillator: the paired oscillator, or the image coming in from the chain. */
  fmSource: FmSource;
  /** How hard it bends (0 = off). */
  fm: number;
  /** Hard sync: restart every time the partner starts a new cycle. */
  sync: boolean;
  // Mix
  /** How this oscillator combines with the image coming in from the chain. */
  mixMode: MixMode;
  mixAmount: number;
}

export const oscillatorDefaults = (over: Partial<OscillatorParams> = {}): OscillatorParams => ({
  enabled: true,
  waveform: 'sine',
  direction: 'vertical',
  freq: 8,
  fine: 0,
  angle: 0,
  phase: 0,
  rate: 0.2,
  pulseWidth: 0.5,
  level: 1,
  offset: 0,
  antiAlias: true,
  fmSource: 'partner',
  fm: 0,
  sync: false,
  mixMode: 'replace',
  mixAmount: 1,
  ...over,
});

/** Shader needs numbers, not names. */
export const WAVEFORM_INDEX: Record<Waveform, number> = { sine: 0, triangle: 1, saw: 2, square: 3 };
export const DIRECTION_INDEX: Record<Direction, number> = { horizontal: 0, vertical: 1, radial: 2 };
export const FM_SOURCE_INDEX: Record<FmSource, number> = { partner: 0, input: 1 };
