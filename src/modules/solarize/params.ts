// Solarize parameters — the darkroom Sabattier effect: tones past a threshold reverse, and a Mackie line
// appears along the contour where they reverse.
import type { ModuleParams } from '../../engine/types';
import type { MixMode } from '../common/mix';

/** Mackie line look: none, a bright halo, a dark line, or a colour of your choice. */
export type SolarizeLines = 'off' | 'white' | 'black' | 'colour';
/** mono = silver print, keep = the picture's own colours, duotone = shadows → highlights between 2 colours. */
export type SolarizeColour = 'mono' | 'keep' | 'duotone';

export interface SolarizeParams extends ModuleParams {
  // Curve
  /** Brightness where the tones turn back (0–1). */
  threshold: number;
  /** 0 = untouched … 1 = full reversal curve. */
  amount: number;
  /** How many times the reversal repeats (1–8; in-between values work too). */
  folds: number;
  /** Slides the fold points (cycles). */
  phase: number;
  /** Moves the fold points by itself (cycles per second, either direction). */
  drift: number;
  /** Rounds the sharp turn of the curve. */
  softness: number;
  /** Reverse R, G and B separately (psychedelic colour) instead of the brightness. */
  perChannel: boolean;
  // Mackie lines
  lines: SolarizeLines;
  lineColour: string;
  /** Line width as a fraction of the frame height. */
  lineWidth: number;
  /** Soft halo around the line (0–1). */
  glow: number;
  lineStrength: number;
  // Colour
  colourMode: SolarizeColour;
  shadow: string;
  highlight: string;
  contrast: number;
  brightness: number;
  /** Turn the whole result into its negative. */
  negative: boolean;
  mixMode: MixMode;
  mixAmount: number;
}

export const solarizeDefaults = (): SolarizeParams => ({
  enabled: false,
  threshold: 0.5,
  amount: 1,
  folds: 1,
  phase: 0,
  drift: 0,
  softness: 0,
  perChannel: false,
  lines: 'off',
  lineColour: '#ffffff',
  lineWidth: 0.004,
  glow: 0,
  lineStrength: 1,
  colourMode: 'mono',
  shadow: '#000000',
  highlight: '#ffffff',
  contrast: 1,
  brightness: 0,
  negative: false,
  mixMode: 'replace',
  mixAmount: 1,
});

export const LINES_INDEX: Record<SolarizeLines, number> = { off: 0, white: 1, black: 2, colour: 3 };
export const COLOUR_INDEX: Record<SolarizeColour, number> = { mono: 0, keep: 1, duotone: 2 };
