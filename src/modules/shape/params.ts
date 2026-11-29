// Shape parameters — web version of one channel of the LZX DSG3 Dual Shape.
import type { ModuleParams } from '../../engine/types';
import type { MixMode } from '../common/mix';

/** Where an axis signal comes from: the shape's own position, or an oscillator (like patching). */
export type AxisSource = 'builtin' | 'oscA' | 'oscB';
export type ShapeType = 'diamond' | 'square' | 'cross' | 'xlines' | 'circle' | 'star';
export type ShapeFill = 'gradient' | 'solid';

export interface ShapeParams extends ModuleParams {
  shape: ShapeType;
  /** gradient = raw soft shape signal, solid = hard-edged shape. */
  fill: ShapeFill;
  /** Solid only: where the edge sits (bigger = smaller shape; below 0 grows past its box). */
  threshold: number;
  /** Solid only: edge blur. */
  softness: number;
  // Inputs
  hSource: AxisSource;
  vSource: AxisSource;
  // Axes (DSG3 switches, made continuous)
  /** 1 = single peak (▲), 2 = double (M), up to 16. */
  foldH: number;
  foldV: number;
  /** −1 pinched … 0 straight … +1 fat. */
  curveH: number;
  curveV: number;
  // Transform (built-in axes)
  /** Centre, −1…1 (±0.5 = frame edge). */
  x: number;
  y: number;
  /** Master size: scales width and height together. */
  scale: number;
  /** Size in frame heights. */
  width: number;
  height: number;
  /** Built-in grid: copies across the shape's size (1 = single shape). */
  repeat: number;
  /** Degrees. */
  rotation: number;
  /** Degrees per second (negative = other way). */
  spin: number;
  // Output
  invert: boolean;
  level: number;
  offset: number;
  mixMode: MixMode;
  mixAmount: number;
}

export const shapeDefaults = (over: Partial<ShapeParams> = {}): ShapeParams => ({
  enabled: false,
  shape: 'diamond',
  fill: 'solid',
  threshold: 0.5,
  softness: 0.01,
  hSource: 'builtin',
  vSource: 'builtin',
  foldH: 1,
  foldV: 1,
  curveH: 0,
  curveV: 0,
  x: 0,
  y: 0,
  scale: 1,
  width: 0.8,
  height: 0.8,
  repeat: 1,
  rotation: 0,
  spin: 0,
  invert: false,
  level: 1,
  offset: 0,
  mixMode: 'multiply',
  mixAmount: 1,
  ...over,
});

export const AXIS_SOURCE_INDEX: Record<AxisSource, number> = { builtin: 0, oscA: 1, oscB: 2 };
export const SHAPE_INDEX: Record<ShapeType, number> = {
  diamond: 0, square: 1, cross: 2, xlines: 3, circle: 4, star: 5,
};
