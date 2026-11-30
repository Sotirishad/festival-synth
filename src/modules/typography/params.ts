// Typography parameters — live text over the picture. Sizes and positions are frame fractions, so the text
// looks the same in the preview and in any export size.
import type { ModuleParams } from '../../engine/types';
import type { MixMode } from '../common/mix';
import type { TapId } from '../common/taps';

export type TypoAlign = 'left' | 'centre' | 'right';
/** fill = solid letters, outline = only the contour, both = filled with a contour on top. */
export type TypoStyle = 'fill' | 'outline' | 'both';
/** straight line, sine wave, circle, or the baseline riding a tap's brightness (e.g. Oscillator A). */
export type TypoPath = 'straight' | 'wave' | 'orbit' | 'follow';
/** clean = crisp letters; break = the letters shatter (style below). */
export type TypoMode = 'clean' | 'break';
/** pixel = square blocks; scanline = thin lines sliding sideways; video = warped / masked by a picture;
 *  slice = bands that jump, each with its own RGB split. */
export type BreakStyle = 'pixel' | 'scanline' | 'video' | 'slice';
/** warp = the picture bends the letters; mask = letters only where the picture is bright; both. */
export type VideoMode = 'warp' | 'mask' | 'both';
export type ScatterDir = 'both' | 'sideways' | 'updown';

export interface TypographyParams extends ModuleParams {
  /** The text (Enter = new line). */
  text: string;
  /** Font family name (built-in, uploaded or system). */
  font: string;
  bold: boolean;
  italic: boolean;
  style: TypoStyle;
  /** Outline thickness as a fraction of the letter size. */
  outlineWidth: number;
  /** Letter size (em) as a fraction of the frame height. */
  size: number;
  /** Extra space between letters, in em (negative = tighter). Also the "breathe" target. */
  tracking: number;
  /** Line distance, in em. */
  leading: number;
  align: TypoAlign;
  /** Position: 0 = centre, ±0.5 = frame edge. */
  x: number;
  y: number;
  /** Degrees. */
  rotation: number;
  fill: string;
  outlineColour: string;
  // Clean Motion (meant to be moved by sound through routes)
  /** Pulse: multiplies the size. */
  scale: number;
  /** Lifts the text up, in letter heights. */
  bounce: number;
  /** Tilts the text, degrees. */
  sway: number;
  // Path
  path: TypoPath;
  /** Wave / follow height, as a fraction of the frame height. */
  pathAmount: number;
  /** Wave length / orbit radius, as a fraction of the frame height. */
  pathSize: number;
  /** Travel along the path (cycles per second, either direction). Freezes while paused. */
  pathSpeed: number;
  /** Letters turn with the path (wave / orbit). */
  pathTilt: boolean;
  /** Which picture the baseline follows (path = follow). */
  followSource: TapId;
  // Break mode
  mode: TypoMode;
  breakStyle: BreakStyle;
  /** 0 = nothing breaks … 1 = every piece breaks. Drive it with loudness. */
  breakAmount: number;
  /** Block size / line thickness, as a fraction of the frame height. */
  pieceSize: number;
  /** How far broken pieces fly (0–1 → up to half the frame). */
  scatter: number;
  scatterDir: ScatterDir;
  /** Share of broken pieces that vanish. */
  dropout: number;
  /** 0 = broken pieces keep crisp letter edges … 1 = solid pixel blocks. */
  pixelate: number;
  /** Scanlines: dark gaps between the lines. */
  gaps: number;
  /** New random pattern this many times per second (0 = still). Freezes while paused. */
  jitter: number;
  /** Shatter pattern 1–8 (a dropdown, so triggers can pick a new one on the beat). */
  pattern: number;
  /** Video displacement: which picture moves / cuts the text. */
  videoSource: TapId;
  videoMode: VideoMode;
  /** Mask: brightness where the letters are cut. */
  maskThreshold: number;
  /** Mask: show the letters on the dark side instead. */
  maskInvert: boolean;
  /** Red, green and blue pulled apart (0–1 → up to 5 % of the frame height). Works in every break style. */
  rgbSplit: number;
  mixMode: MixMode;
  mixAmount: number;
}

export const typographyDefaults = (): TypographyParams => ({
  enabled: false,
  text: 'FESTIVAL',
  font: 'Inter Variable',
  bold: true,
  italic: false,
  style: 'fill',
  outlineWidth: 0.03,
  size: 0.2,
  tracking: 0,
  leading: 1.1,
  align: 'centre',
  x: 0,
  y: 0,
  rotation: 0,
  fill: '#ffffff',
  outlineColour: '#ffffff',
  scale: 1,
  bounce: 0,
  sway: 0,
  path: 'straight',
  pathAmount: 0.1,
  pathSize: 0.6,
  pathSpeed: 0,
  pathTilt: true,
  followSource: 'oscA',
  mode: 'clean',
  breakStyle: 'pixel',
  breakAmount: 0.5,
  pieceSize: 0.03,
  scatter: 0.3,
  scatterDir: 'both',
  dropout: 0.3,
  pixelate: 0,
  gaps: 0.3,
  jitter: 0,
  pattern: 1,
  videoSource: 'mediaA',
  videoMode: 'warp',
  maskThreshold: 0.5,
  maskInvert: false,
  rgbSplit: 0,
  mixMode: 'replace',
  mixAmount: 1,
});

export const SCATTER_DIR_INDEX: Record<ScatterDir, number> = { both: 0, sideways: 1, updown: 2 };
export const BREAK_STYLE_INDEX: Record<BreakStyle, number> = { pixel: 0, scanline: 1, video: 2, slice: 3 };
export const VIDEO_MODE_INDEX: Record<VideoMode, number> = { warp: 0, mask: 1, both: 2 };
