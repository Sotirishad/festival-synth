// Break: pixelate + slice. Neutral by default (0 / 0); meant to be driven by triggers or routes.
import type { ModuleParams } from '../../engine/types';

export interface BreakParams extends ModuleParams {
  /** 0 = off … 1 = huge blocks. */
  pixelate: number;
  /** 0 = off … 1 = vertical slices slide a long way up/down. */
  slice: number;
  /** How many vertical slices. */
  slices: number;
  /** How often the slice pattern changes (per second). */
  sliceSpeed: number;
}

export const breakDefaults = (): BreakParams => ({ enabled: true, pixelate: 0, slice: 0, slices: 12, sliceSpeed: 4 });
