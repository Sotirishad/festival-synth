// Typography "Break" sub-folder: mode (clean / break), shatter style and its sliders, and the
// "add suggested break routes + beat trigger" button.

import type { FolderApi } from 'tweakpane';
import { addCurvedSlider } from '../../ui/curvedSlider';
import { TAP_SOURCES, tapOptions, type TapId } from '../common/taps';
import type { TypographyParams } from './params';

const PATTERNS: Record<string, number> = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [String(i + 1), i + 1]));

export interface BreakHooks {
  addBreakRoutes(): void;
  /** Is this picture on and above Typography in the patch (so it can be tapped)? */
  tapReady(id: TapId): boolean;
}

export function addBreakControls(folder: FolderApi, p: TypographyParams, hooks: BreakHooks): void {
  const f = folder.addFolder({ title: 'Break' });
  f.addBinding(p, 'mode', { options: { clean: 'clean', break: 'break' } });
  const style = f.addBinding(p, 'breakStyle', {
    label: 'style',
    options: {
      'pixel shatter': 'pixel', 'scanline shatter': 'scanline', 'video displacement': 'video', 'slice / RGB fracture': 'slice',
    },
  });
  const source = f.addBinding(p, 'videoSource', { label: 'picture', options: tapOptions(['typography']) });
  const vmode = f.addBinding(p, 'videoMode', { label: 'video mode', options: { warp: 'warp', mask: 'mask', 'warp + mask': 'both' } });
  const info = {
    get hint() {
      return hooks.tapReady(p.videoSource)
        ? `${TAP_SOURCES[p.videoSource]} moves the text`
        : `${TAP_SOURCES[p.videoSource]} is off or below Typography in the patch — no effect`;
    },
  };
  const hint = f.addBinding(info, 'hint', { readonly: true, label: '' });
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
  const threshold = f.addBinding(p, 'maskThreshold', { label: 'mask threshold', min: 0, max: 1 });
  const invert = f.addBinding(p, 'maskInvert', { label: 'invert mask' });
  const split = f.addBinding(p, 'rgbSplit', { label: 'RGB split', min: 0, max: 1 });
  const jitter = f.addBinding(p, 'jitter', { label: 'jitter /s', min: 0, max: 20 });
  const pattern = f.addBinding(p, 'pattern', { options: PATTERNS });
  const routes = f.addButton({ title: 'add suggested break routes + beat trigger' }).on('click', hooks.addBreakRoutes);

  const update = () => {
    const on = p.mode === 'break';
    const st = p.breakStyle;
    const video = st === 'video';
    const warp = video && p.videoMode !== 'mask';
    const mask = video && p.videoMode !== 'warp';
    const show = (c: { hidden: boolean }, when: boolean) => (c.hidden = !(on && when));
    for (const c of [style, amount, split, routes]) show(c, true);
    for (const c of [source, vmode, hint]) show(c, video);
    show(size, !video || (warp && p.pixelate > 0));
    show(scatter, !video || warp);
    show(dir, st === 'pixel' || st === 'slice' || warp);
    show(pixelate, st === 'pixel' || st === 'scanline' || warp);
    show(dropout, !video);
    show(gaps, st === 'scanline');
    for (const c of [threshold, invert]) show(c, mask);
    for (const c of [jitter, pattern]) show(c, !video);
  };
  update();
  f.on('change', update);
}
