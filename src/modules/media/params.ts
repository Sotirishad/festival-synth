// Media parameters — your own picture (JPEG / PNG / SVG) as a source in the rack.
// Only how the picture is shown lives here; the picture itself is never stored in the state.
import type { ModuleParams } from '../../engine/types';
import type { MixMode } from '../common/mix';

/**
 * fit = whole picture visible (bars), fill = covers the frame (crops), stretch = frame shape,
 * width / height = picture width or height equals the frame's.
 */
export type MediaFit = 'fit' | 'fill' | 'stretch' | 'width' | 'height';
/** What shows outside the picture: black, the picture repeated, repeated + mirrored, or the incoming picture. */
export type MediaOutside = 'black' | 'repeat' | 'mirror' | 'transparent';

export interface MediaParams extends ModuleParams {
  fit: MediaFit;
  outside: MediaOutside;
  // Transform (frame fractions: ±0.5 = frame edge)
  x: number;
  y: number;
  /** × size (log 0.05–20). */
  scale: number;
  /** Degrees. */
  rotation: number;
  /** Degrees per second (own clock, freezes with pause). */
  spin: number;
  mirrorH: boolean;
  mirrorV: boolean;
  // Colour
  brightness: number;
  contrast: number;
  saturation: number;
  /** Degrees. */
  hue: number;
  mono: boolean;
  invert: boolean;
  /** Use the PNG / SVG transparency: see-through parts show the incoming picture. */
  useAlpha: boolean;
  /** Output gain (up to 8 = overdrive, like the oscillators). */
  level: number;
  mixMode: MixMode;
  mixAmount: number;
  // Video (MP4 clips only)
  /** Play / freeze (a switch, so triggers can freeze the clip on the beat). */
  play: boolean;
  /** × playback speed (log 1/16 … 16). */
  speed: number;
  /** On = jump back to start at the end; off = hold the last frame. */
  loop: boolean;
  /** Part of the clip that plays, as fractions 0–1 of its length. */
  clipStart: number;
  clipEnd: number;
  /** Which file of the set is on show (1 = first). A dropdown, so triggers / scenes can step it. */
  item: number;
  /** Cue point 1–8 (evenly across start → end). Changing it jumps the clip there — triggers can step it on the beat. */
  cue: number;
}

export const mediaDefaults = (over: Partial<MediaParams> = {}): MediaParams => ({
  enabled: false,
  fit: 'fit',
  outside: 'black',
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  spin: 0,
  mirrorH: false,
  mirrorV: false,
  brightness: 0,
  contrast: 1,
  saturation: 1,
  hue: 0,
  mono: false,
  invert: false,
  useAlpha: true,
  level: 1,
  mixMode: 'replace',
  mixAmount: 1,
  play: true,
  speed: 1,
  loop: true,
  clipStart: 0,
  clipEnd: 1,
  cue: 1,
  item: 1,
  ...over,
});

export const OUTSIDE_INDEX: Record<MediaOutside, number> = { black: 0, repeat: 1, mirror: 2, transparent: 3 };

/** Size of the picture's box in frame-height units (frame = aspect × 1). */
export function mediaBox(fit: MediaFit, imgAspect: number, frameAspect: number): [number, number] {
  const byHeight: [number, number] = [imgAspect, 1];
  const byWidth: [number, number] = [frameAspect, frameAspect / imgAspect];
  switch (fit) {
    case 'stretch': return [frameAspect, 1];
    case 'width': return byWidth;
    case 'height': return byHeight;
    case 'fill': return imgAspect > frameAspect ? byHeight : byWidth;
    default: return imgAspect > frameAspect ? byWidth : byHeight;
  }
}
