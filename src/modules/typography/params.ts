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
  mixMode: 'replace',
  mixAmount: 1,
});
