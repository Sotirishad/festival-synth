// Break: pixelate + slice (vertical / horizontal / both). Neutral by default (0 / 0); meant to be driven by triggers or routes.
import type { ModuleParams } from '../../engine/types';

/** vertical = columns slide up–down · horizontal = rows slide sideways · both = columns, then rows. */
export type SliceDir = 'vertical' | 'horizontal' | 'both';
export const SLICE_DIR_INDEX: Record<SliceDir, number> = { vertical: 0, horizontal: 1, both: 2 };

export interface BreakParams extends ModuleParams {
  /** 0 = off … 1 = huge blocks. */
  pixelate: number;
  /** 0 = off … 1 = slices slide a long way. */
  slice: number;
  /** How many slices (across the frame, in each direction). */
  slices: number;
  sliceDir: SliceDir;
  /** How often the slice pattern changes (per second). */
  sliceSpeed: number;
}

export const breakDefaults = (): BreakParams => ({ enabled: true, pixelate: 0, slice: 0, slices: 12, sliceDir: 'vertical', sliceSpeed: 4 });
