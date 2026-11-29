// Encoder parameters — web version of the LZX ESG3 Encoder: the output stage where
// separate signals become the red, green and blue of the picture.
import type { ModuleParams } from '../../engine/types';
import type { TapId } from '../common/taps';

/** What feeds a channel: the incoming picture (same colour or its brightness), a tapped module, or nothing. */
export type ChannelSource = 'in' | 'inLuma' | TapId | 'off';

export interface EncoderParams extends ModuleParams {
  rSource: ChannelSource;
  /** Gain (CONTRAST knob). Negative inverts. */
  rContrast: number;
  /** Offset (BRIGHTNESS knob). */
  rBrightness: number;
  gSource: ChannelSource;
  gContrast: number;
  gBrightness: number;
  bSource: ChannelSource;
  bContrast: number;
  bBrightness: number;
  // Master
  /** Output brightness only (the Y output): black & white. */
  monochrome: boolean;
  contrast: number;
  brightness: number;
  /** Mid-tones: < 1 darker, > 1 brighter. */
  gamma: number;
  saturation: number;
}

/** Neutral: the picture passes through unchanged. */
export const encoderDefaults = (): EncoderParams => ({
  enabled: true,
  rSource: 'in', rContrast: 1, rBrightness: 0,
  gSource: 'in', gContrast: 1, gBrightness: 0,
  bSource: 'in', bContrast: 1, bBrightness: 0,
  monochrome: false,
  contrast: 1,
  brightness: 0,
  gamma: 1,
  saturation: 1,
});
