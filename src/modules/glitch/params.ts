// Glitch: horizontal bands of the picture jump sideways (block tear).
// Fixed final stage, runs just before Real mode so the bands still get the analog texture.
import type { ModuleParams } from '../../engine/types';

export interface GlitchParams extends ModuleParams {
  /** How many bands glitch at once (0 = none, 1 = all). */
  chance: number;
  /** Band height as a fraction of the frame height (thin slivers ↔ huge blocks). */
  bandSize: number;
  /** 0 = all bands the same height, 1 = very mixed heights. */
  sizeVariation: number;
  /** How far a band jumps sideways, as a fraction of frame width. */
  shift: number;
  /** How often the glitch pattern changes (times per second). */
  speed: number;
}

export const glitchDefaults = (): GlitchParams => ({
  enabled: false,
  chance: 0.15,
  bandSize: 0.04,
  sizeVariation: 0.5,
  shift: 0.05,
  speed: 4,
});
