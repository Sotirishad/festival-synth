// Color mix parameters: turn the (mostly grayscale) signal into colour.
import type { ModuleParams } from '../../engine/types';
import type { MixMode } from '../common/mix';

/** palette = gradient map to your colours · rainbow = hue wheel · matrix = mix R/G/B into R/G/B */
export type ColorMode = 'palette' | 'rainbow' | 'matrix';
export type PaletteBlend = 'smooth' | 'hard';

export interface ColorMixParams extends ModuleParams {
  mode: ColorMode;
  // Palette (stored as #rrggbb so presets / brand palettes can reuse them)
  count: number;
  c1: string;
  c2: string;
  c3: string;
  c4: string;
  c5: string;
  /** smooth gradients, or hard flat colour bands. */
  blend: PaletteBlend;
  // Palette + rainbow
  /** How many times the palette / colour wheel repeats over the brightness range. */
  repeat: number;
  /** Slides the colours along, 0–1 = one full cycle. */
  shift: number;
  /** Animates the shift: cycles per second (negative = other way). */
  flow: number;
  /** Rainbow only: dark stays dark (on) or full-strength hues everywhere (off). */
  keepBrightness: boolean;
  // RGB matrix: output channel from input R / G / B
  rFromR: number; rFromG: number; rFromB: number;
  gFromR: number; gFromG: number; gFromB: number;
  bFromR: number; bFromG: number; bFromB: number;
  // Finishing
  hue: number;
  saturation: number;
  contrast: number;
  brightness: number;
  mixMode: MixMode;
  mixAmount: number;
}

export const colorMixDefaults = (): ColorMixParams => ({
  enabled: false,
  mode: 'palette',
  count: 3,
  c1: '#0b0d2e',
  c2: '#ff3d8b',
  c3: '#ffd23f',
  c4: '#2ec4b6',
  c5: '#f4f1de',
  blend: 'smooth',
  repeat: 1,
  shift: 0,
  flow: 0,
  keepBrightness: false,
  rFromR: 1, rFromG: 0, rFromB: 0,
  gFromR: 0, gFromG: 1, gFromB: 0,
  bFromR: 0, bFromG: 0, bFromB: 1,
  hue: 0,
  saturation: 1,
  contrast: 1,
  brightness: 0,
  mixMode: 'replace',
  mixAmount: 1,
});

export const COLOR_MODE_INDEX: Record<ColorMode, number> = { palette: 0, rainbow: 1, matrix: 2 };

/** '#rrggbb' → [r, g, b] in 0..1 (falls back to black on bad input). */
export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})/i.exec(hex.trim());
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
