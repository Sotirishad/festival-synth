// Turns the Format settings into concrete numbers: output pixels, physical size, megapixels.

import { findPreset, type PresetUnit } from './presets';

export type Orientation = 'portrait' | 'landscape';

/** Lives in state.format (plain JSON). */
export interface FormatSettings {
  /** Preset id from presets.ts, or 'custom'. */
  preset: string;
  orientation: Orientation;
  /** Dots/pixels per inch. Print: sets the pixel count. Digital: saved in the file, sets print size. */
  dpi: number;
  /** Print only: extra edge around the trim, in mm. */
  bleedMm: number;
  customWidth: number;
  customHeight: number;
  customUnit: PresetUnit;
}

export const formatDefaults = (): FormatSettings => ({
  preset: 'fullhd',
  orientation: 'landscape',
  dpi: 300,
  bleedMm: 0,
  customWidth: 2000,
  customHeight: 500,
  customUnit: 'px',
});

export interface ResolvedFormat {
  label: string;
  isPrint: boolean;
  /** Full output size in pixels (including bleed). */
  widthPx: number;
  heightPx: number;
  /** Bleed in pixels on each side (0 for digital). */
  bleedPx: number;
  /** Trim (finished) size in mm. */
  widthMm: number;
  heightMm: number;
  megapixels: number;
  /** Larger than the GPU can draw in one go → Phase 4 export must tile it. */
  exceedsGpu: boolean;
}

const MM_PER_INCH = 25.4;

export function resolveFormat(f: FormatSettings, gpuMax: number): ResolvedFormat {
  const preset = findPreset(f.preset);
  const unit: PresetUnit = preset ? preset.unit : f.customUnit;
  let w = Math.max(1, preset ? preset.width : f.customWidth);
  let h = Math.max(1, preset ? preset.height : f.customHeight);
  // Flip to the requested orientation (squares stay square).
  if ((f.orientation === 'landscape' && h > w) || (f.orientation === 'portrait' && w > h)) [w, h] = [h, w];

  const dpi = Math.max(1, f.dpi);
  const isPrint = unit === 'mm';
  const bleedMm = isPrint ? Math.max(0, f.bleedMm) : 0;
  const toPx = (mmVal: number) => Math.round((mmVal / MM_PER_INCH) * dpi);

  const widthPx = isPrint ? toPx(w + 2 * bleedMm) : Math.round(w);
  const heightPx = isPrint ? toPx(h + 2 * bleedMm) : Math.round(h);
  const widthMm = isPrint ? w : (w / dpi) * MM_PER_INCH;
  const heightMm = isPrint ? h : (h / dpi) * MM_PER_INCH;

  return {
    label: preset ? `${preset.label}` : 'Custom',
    isPrint,
    widthPx,
    heightPx,
    bleedPx: isPrint ? toPx(bleedMm) : 0,
    widthMm,
    heightMm,
    megapixels: (widthPx * heightPx) / 1e6,
    exceedsGpu: Math.max(widthPx, heightPx) > gpuMax,
  };
}

/** Human-readable summary for the panel's info line. */
export function describeFormat(r: ResolvedFormat, f: FormatSettings): string {
  const mmText = `${Math.round(r.widthMm)} × ${Math.round(r.heightMm)} mm`;
  const lines = [
    `${r.label} ${f.orientation} · ${mmText} @ ${f.dpi} ${r.isPrint ? 'dpi' : 'ppi'}`,
    `${r.widthPx} × ${r.heightPx} px · ${r.megapixels.toFixed(1)} MP` +
      (r.bleedPx > 0 ? ` (incl. ${f.bleedMm} mm bleed)` : ''),
  ];
  if (r.exceedsGpu) lines.push('⚠ too big for one GPU pass → tiled export');
  return lines.join('\n');
}
