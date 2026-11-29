// "Format" folder: artwork size, orientation, DPI/PPI and bleed. First folder in the panel.

import type { Pane } from 'tweakpane';
import { describeFormat, formatDefaults, resolveFormat, type FormatSettings } from '../format/format';
import { findPreset, naturalOrientation, presetOptions } from '../format/presets';
import { addResetButton } from './resetButton';

export function addFormatFolder(pane: Pane, f: FormatSettings, gpuMax: number): void {
  const folder = pane.addFolder({ title: 'Format' });

  const size = folder.addBinding(f, 'preset', { label: 'size', options: presetOptions() });
  folder.addBinding(f, 'orientation', { options: { portrait: 'portrait', landscape: 'landscape' } });

  const dpiList = folder.addBinding(f, 'dpi', {
    label: 'dpi / ppi',
    options: { '72': 72, '96': 96, '150': 150, '300': 300, '600': 600, '1200': 1200 },
  });
  const dpiExact = folder.addBinding(f, 'dpi', { label: 'exact dpi', min: 1, max: 2400, step: 1 });

  const bleed = folder.addBinding(f, 'bleedMm', { label: 'bleed (mm)', min: 0, max: 10, step: 0.5 });

  const customW = folder.addBinding(f, 'customWidth', { label: 'width', min: 1, step: 1 });
  const customH = folder.addBinding(f, 'customHeight', { label: 'height', min: 1, step: 1 });
  const customUnit = folder.addBinding(f, 'customUnit', { label: 'unit', options: { px: 'px', mm: 'mm' } });

  // Show/hide fields that only apply to custom or print sizes.
  const update = () => {
    const isCustom = f.preset === 'custom';
    customW.hidden = customH.hidden = customUnit.hidden = !isCustom;
    const isPrint = isCustom ? f.customUnit === 'mm' : findPreset(f.preset)?.unit === 'mm';
    bleed.hidden = !isPrint;
  };
  update();

  // Read-only summary, recalculated every time the panel reads it (always live).
  const info = {
    get text() {
      return describeFormat(resolveFormat(f, gpuMax), f);
    },
  };
  folder.addBinding(info, 'text', { label: 'output', readonly: true, multiline: true, rows: 3, interval: 250 });

  // First time you pick a preset, use its natural orientation (phones portrait, video landscape…).
  size.on('change', () => {
    const p = findPreset(f.preset);
    if (p && p.width !== p.height) f.orientation = naturalOrientation(p);
    pane.refresh();
  });
  // Keep the dpi dropdown and exact field in step with each other.
  dpiList.on('change', () => dpiExact.refresh());
  dpiExact.on('change', () => dpiList.refresh());
  folder.on('change', update);

  addResetButton(folder, f, formatDefaults, { after: update });
}
