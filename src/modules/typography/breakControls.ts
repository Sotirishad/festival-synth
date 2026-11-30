// Typography "Break" sub-folder: mode (clean / break), shatter style and its sliders, and the
// "add suggested break routes + beat trigger" button.

import type { FolderApi } from 'tweakpane';
import { addCurvedSlider } from '../../ui/curvedSlider';
import type { TypographyParams } from './params';

const PATTERNS: Record<string, number> = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [String(i + 1), i + 1]));

export function addBreakControls(folder: FolderApi, p: TypographyParams, addBreakRoutes: () => void): void {
  const f = folder.addFolder({ title: 'Break' });
  f.addBinding(p, 'mode', { options: { clean: 'clean', break: 'break' } });
  const style = f.addBinding(p, 'breakStyle', {
    label: 'style',
    options: { 'pixel shatter': 'pixel', 'scanline shatter': 'scanline' },
  });
  const amount = f.addBinding(p, 'breakAmount', { label: 'amount', min: 0, max: 1 });
  const size = addCurvedSlider(f, p, 'pieceSize', { curve: 'log', min: 0.002, max: 0.25, label: 'piece size' });
  const scatter = f.addBinding(p, 'scatter', { min: 0, max: 1 });
  const dir = f.addBinding(p, 'scatterDir', {
    label: 'direction',
    options: { both: 'both', sideways: 'sideways', 'up–down': 'updown' },
  });
  const dropout = f.addBinding(p, 'dropout', { min: 0, max: 1 });
  const pixelate = f.addBinding(p, 'pixelate', { min: 0, max: 1 });
  const gaps = f.addBinding(p, 'gaps', { min: 0, max: 1 });
  const jitter = f.addBinding(p, 'jitter', { label: 'jitter /s', min: 0, max: 20 });
  const pattern = f.addBinding(p, 'pattern', { options: PATTERNS });
  const routes = f.addButton({ title: 'add suggested break routes + beat trigger' }).on('click', addBreakRoutes);

  const update = () => {
    const on = p.mode === 'break';
    for (const c of [style, amount, size, scatter, dropout, pixelate, jitter, pattern, routes]) c.hidden = !on;
    dir.hidden = !on || p.breakStyle !== 'pixel';
    gaps.hidden = !on || p.breakStyle !== 'scanline';
  };
  update();
  f.on('change', update);
}
