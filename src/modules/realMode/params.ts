// Real mode: the dirt of a real analog video signal. Always the last stage before the screen.
// All sizes are fractions of the frame or tied to `lines`, never pixels → same look at 4K export.
import type { ModuleParams } from '../../engine/types';

export interface RealModeParams extends ModuleParams {
  /** Master: scales every effect below (0 = clean, 1 = as set, up to 3 = overdriven). */
  amount: number;
  // Lines
  /** Number of video lines (240 ≈ VHS, 576 ≈ PAL, 1080 ≈ HD). Effects work per line. */
  lines: number;
  /** Darkness between lines. */
  scanlines: number;
  // Smear & ringing
  /** Horizontal blur trailing to the right (analog bandwidth). */
  smear: number;
  /** Strength of the echo spikes that edges throw to the right. */
  ring: number;
  /** Distance between echoes, as a fraction of frame width. */
  ringSpacing: number;
  /** How long the echoes last (0 = one spike, 0.95 = long comb). */
  ringDecay: number;
  // Colour
  /** Red and blue pulled apart sideways. */
  chromaShift: number;
  /** Colour smeared more than brightness. */
  chromaBleed: number;
  // Jitter & sync
  /** Random sideways shift per line. */
  jitter: number;
  /** How often the jitter changes (times per second). */
  jitterSpeed: number;
  /** Top of the frame bends sideways (flagging). Negative = other way. */
  flag: number;
  /** Picture slides sideways inside the frame. */
  hShift: number;
  /** Vertical roll speed (frames per second, negative = upwards). */
  vRoll: number;
  // Noise
  /** Grain. */
  noise: number;
  /** White dropout dashes on random lines. */
  streaks: number;
}

export const realModeDefaults = (): RealModeParams => ({
  enabled: false,
  amount: 1,
  lines: 576,
  scanlines: 0.25,
  smear: 0.15,
  ring: 0.6,
  ringSpacing: 0.004,
  ringDecay: 0.6,
  chromaShift: 0.15,
  chromaBleed: 0.4,
  jitter: 0.1,
  jitterSpeed: 12,
  flag: 0.15,
  hShift: 0,
  vRoll: 0,
  noise: 0.08,
  streaks: 0.15,
});
