// Artwork size presets. Digital sizes are in pixels, print sizes in millimetres.
// Width/height are given in the preset's natural orientation; the Format panel can flip any of them.

export type PresetUnit = 'px' | 'mm';

export interface FormatPreset {
  id: string;
  group: string;
  label: string;
  width: number;
  height: number;
  unit: PresetUnit;
}

const px = (group: string, id: string, label: string, width: number, height: number): FormatPreset =>
  ({ id, group, label, width, height, unit: 'px' });
const mm = (id: string, label: string, width: number, height: number): FormatPreset =>
  ({ id, group: 'Print', label, width, height, unit: 'mm' });

export const PRESETS: FormatPreset[] = [
  // Video / screens
  px('Screen', 'hd', 'HD', 1280, 720),
  px('Screen', 'fullhd', 'Full HD', 1920, 1080),
  px('Screen', 'qhd', '2K / QHD', 2560, 1440),
  px('Screen', 'uhd4k', '4K UHD', 3840, 2160),
  px('Screen', 'uhd8k', '8K', 7680, 4320),
  // Web / social
  px('Web', 'square', 'Square 1:1', 1080, 1080),
  px('Web', 'portrait45', 'Portrait 4:5', 1080, 1350),
  px('Web', 'story', 'Story / Reel 9:16', 1080, 1920),
  px('Web', 'linkpreview', 'Link preview', 1200, 630),
  px('Web', 'banner', 'Web banner', 1500, 500),
  // iPhone (native screen resolution)
  px('iPhone', 'iphone61', 'iPhone 6.1"', 1179, 2556),
  px('iPhone', 'iphonepro', 'iPhone Pro 6.3"', 1206, 2622),
  px('iPhone', 'iphonepromax', 'iPhone Pro Max 6.9"', 1320, 2868),
  px('iPhone', 'iphonese', 'iPhone SE', 750, 1334),
  // iPad (native screen resolution)
  px('iPad', 'ipadmini', 'iPad mini', 1488, 2266),
  px('iPad', 'ipadair11', 'iPad Air 11"', 1640, 2360),
  px('iPad', 'ipadpro11', 'iPad Pro 11"', 1668, 2420),
  px('iPad', 'ipadpro13', 'iPad Pro 13"', 2064, 2752),
  // Print, ISO A series
  mm('a0', 'A0', 841, 1189),
  mm('a1', 'A1', 594, 841),
  mm('a2', 'A2', 420, 594),
  mm('a3', 'A3', 297, 420),
  mm('a4', 'A4', 210, 297),
  mm('a5', 'A5', 148, 210),
  mm('a6', 'A6', 105, 148),
];

export const findPreset = (id: string) => PRESETS.find((p) => p.id === id);

/** Dropdown options for Tweakpane: "Screen · Full HD — 1920 × 1080 px" → id. */
export function presetOptions(): Record<string, string> {
  const opts: Record<string, string> = {};
  for (const p of PRESETS) opts[`${p.group} · ${p.label} — ${p.width} × ${p.height} ${p.unit}`] = p.id;
  opts['Custom…'] = 'custom';
  return opts;
}

/** Orientation a preset naturally has (used when you first pick it). */
export const naturalOrientation = (p: FormatPreset) => (p.width > p.height ? 'landscape' : 'portrait');
