// One-click Solarize looks. Each preset is applied on top of the defaults (so a click always gives the
// same look, whatever you had before) and switches the module on. Its place in the patch stays as it is.

import type { FolderApi } from 'tweakpane';
import { solarizeDefaults, type SolarizeParams } from './params';

export const SOLARIZE_PRESETS: Record<string, Partial<SolarizeParams>> = {
  /** Silver print with glowing white outlines (the windmills). */
  'Sabattier Silver': {
    threshold: 0.55, amount: 0.75, softness: 0.15, colourMode: 'mono', contrast: 1.15,
    lines: 'white', lineWidth: 0.003, glow: 0.5, lineStrength: 0.9,
  },
  /** Partial reversal with a crisp dark contour (the portrait). */
  'Mackie Line': {
    threshold: 0.45, amount: 0.5, softness: 0.1, colourMode: 'mono', contrast: 1.1,
    lines: 'black', lineWidth: 0.004, glow: 0, lineStrength: 1,
  },
  /** Per-channel bands in cyan → lime with coloured contours (the video portrait). */
  'Acid Contour': {
    threshold: 0.5, amount: 1, folds: 2, perChannel: true, colourMode: 'duotone',
    shadow: '#00261f', highlight: '#a8f7ff', contrast: 1.3,
    lines: 'colour', lineColour: '#c8ff3d', lineWidth: 0.003, glow: 0.3, lineStrength: 1,
  },
  /** Full reversal as a negative, breathing by itself (drift). */
  'Negative Pulse': {
    threshold: 0.5, amount: 1, negative: true, colourMode: 'keep', drift: 0.25, contrast: 1.2,
  },
  /** Hard poster bands in sunset colours, with dark contours. */
  'Sunset Bands': {
    threshold: 0.5, amount: 1, folds: 2, colourMode: 'gradient', bands: true, contrast: 1.1,
    lines: 'black', lineWidth: 0.003, glow: 0, lineStrength: 1,
  },
  /** Rainbow tones over 3 folds; the folds drift, so the colours flow by themselves. */
  'Spectrum Melt': {
    threshold: 0.5, amount: 1, folds: 3, softness: 0.3, colourMode: 'spectrum', hueRange: 1.5, drift: 0.15,
  },
  /** Four soft folds: liquid-metal bands. */
  'Chrome Fold': {
    threshold: 0.5, amount: 1, folds: 4, softness: 0.35, colourMode: 'mono', contrast: 1.4,
    lines: 'white', lineWidth: 0.0015, glow: 0.2, lineStrength: 0.5,
  },
};

/** Set the module to a preset (in place, so every panel control stays connected). */
export function applySolarizePreset(p: SolarizeParams, name: string): void {
  Object.assign(p, solarizeDefaults(), SOLARIZE_PRESETS[name], { enabled: true });
}

/** "Presets" sub-folder: one button per look, plus "add suggested sound routes". */
export function addPresetControls(folder: FolderApi, p: SolarizeParams, addRoutes: () => void): void {
  const f = folder.addFolder({ title: 'Presets', expanded: false });
  for (const name of Object.keys(SOLARIZE_PRESETS)) {
    f.addButton({ title: name }).on('click', () => {
      applySolarizePreset(p, name);
      folder.refresh();
    });
  }
  f.addButton({ title: 'add suggested sound routes' }).on('click', addRoutes);
}
