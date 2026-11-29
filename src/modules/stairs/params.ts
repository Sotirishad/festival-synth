// Stairs parameters — web version of the LZX Stairs: cut a smooth signal into steps.
import type { ModuleParams } from '../../engine/types';
import type { MixMode } from '../common/mix';

/** steps = flat levels · ramps = each step its own ramp · folds = smooth rings · lines = contour lines only */
export type StairsMode = 'steps' | 'ramps' | 'folds' | 'lines';

export interface StairsParams extends ModuleParams {
  mode: StairsMode;
  /** Number of bands (STEPS knob). In-between values morph smoothly. */
  steps: number;
  /** Slides the bands through the image, 0–1 = one band (PHASE knob). */
  phase: number;
  /** Animates the phase: bands per second (negative = other way). */
  flow: number;
  /** How much of the input range gets cut up (more = more bands in the same area). */
  gain: number;
  offset: number;
  /** Steps mode: hard staircase (0) ↔ soft steps (1). */
  smooth: number;
  /** Lines mode: thickness of each contour line (fraction of a band). */
  lineWidth: number;
  /** On: smooth edges, ultra-fine bands fade to grey. Off: raw edges and moiré interference. */
  antiAlias: boolean;
  invert: boolean;
  level: number;
  mixMode: MixMode;
  mixAmount: number;
}

export const stairsDefaults = (): StairsParams => ({
  enabled: false,
  mode: 'steps',
  steps: 8,
  phase: 0,
  flow: 0,
  gain: 1,
  offset: 0,
  smooth: 0,
  lineWidth: 0.05,
  antiAlias: true,
  invert: false,
  level: 1,
  mixMode: 'replace',
  mixAmount: 1,
});

export const STAIRS_MODE_INDEX: Record<StairsMode, number> = { steps: 0, ramps: 1, folds: 2, lines: 3 };
