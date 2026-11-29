// Ribbons parameters — web version of the LZX Ribbons: pick a window of brightness and slice it.
import type { ModuleParams } from '../../engine/types';
import type { MixMode } from '../common/mix';

/** The output jacks: ramps, key (window), single bits, or the 3 bits as RGB colour. */
export type RibbonsOutput = 'rampUp' | 'rampDown' | 'key' | 'd0' | 'd1' | 'd2' | 'bitsRgb';
export type BitOrder = 'rgb' | 'rbg' | 'grb' | 'gbr' | 'brg' | 'bgr';
export type RibbonsOutside = 'black' | 'original' | 'white';
export type RibbonsEnable = 'always' | 'oscA' | 'oscB';

export interface RibbonsParams extends ModuleParams {
  output: RibbonsOutput;
  /** Which bit drives which colour (bits → RGB only). */
  bitOrder: BitOrder;
  /** Where the window sits, dark (0) ↔ bright (1) (CENTER knob). */
  center: number;
  /** How wide the window is (SPAN knob). */
  span: number;
  /** Moves the center continuously, windows per second (wraps around). */
  sweep: number;
  /** How many times the ramp / 8-level bit pattern repeats inside the window. */
  repeat: number;
  /** Hard (0) ↔ soft (1) window edges. */
  softness: number;
  /** What shows outside the window. */
  outside: RibbonsOutside;
  /** EN jack: only work where this oscillator's wave is high. */
  enable: RibbonsEnable;
  /** EN̄ jack: flip the enable. */
  invertEnable: boolean;
  invert: boolean;
  level: number;
  mixMode: MixMode;
  mixAmount: number;
}

export const ribbonsDefaults = (): RibbonsParams => ({
  enabled: false,
  output: 'bitsRgb',
  bitOrder: 'rgb',
  center: 0.5,
  span: 1,
  sweep: 0,
  repeat: 1,
  softness: 0,
  outside: 'black',
  enable: 'always',
  invertEnable: false,
  invert: false,
  level: 1,
  mixMode: 'replace',
  mixAmount: 1,
});

export const OUTPUT_INDEX: Record<RibbonsOutput, number> = {
  rampUp: 0, rampDown: 1, key: 2, d0: 3, d1: 4, d2: 5, bitsRgb: 6,
};
export const BIT_ORDER_INDEX: Record<BitOrder, number> = { rgb: 0, rbg: 1, grb: 2, gbr: 3, brg: 4, bgr: 5 };
export const OUTSIDE_INDEX: Record<RibbonsOutside, number> = { black: 0, original: 1, white: 2 };
export const ENABLE_INDEX: Record<RibbonsEnable, number> = { always: 0, oscA: 1, oscB: 2 };
