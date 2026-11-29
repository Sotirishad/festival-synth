// "LFOs" section inside the Audio menu: four movement sources for the mod matrix.

import type { FolderApi } from 'tweakpane';
import { addCurvedSlider } from '../ui/curvedSlider';
import { addResetButton } from '../ui/resetButton';
import { lfoDefaults, type LfoSettings } from './lfo';

const SHAPES = {
  sine: 'sine', triangle: 'triangle', 'saw up': 'sawUp', 'saw down': 'sawDown', square: 'square',
  'random steps': 'randomSteps', 'smooth random': 'smoothRandom',
};
const DIVISIONS = {
  '4 bars': '4bars', '2 bars': '2bars', '1 bar': '1bar', '1/2': '1/2', '1/4 (one beat)': '1/4', '1/8': '1/8', '1/16': '1/16',
};

const summary = (i: number, l: LfoSettings) => {
  const shape = Object.entries(SHAPES).find(([, v]) => v === l.shape)?.[0] ?? l.shape;
  const speed = l.sync === 'beat' ? Object.entries(DIVISIONS).find(([, v]) => v === l.division)?.[0] ?? l.division : `${+l.rate.toFixed(2)} Hz`;
  return `LFO ${i + 1} · ${l.enabled ? '' : '(off) '}${shape} · ${speed}${l.bipolar ? ' · ±' : ''}`;
};

export function addLfoFolder(parent: FolderApi, lfos: LfoSettings[], values: number[]): void {
  const folder = parent.addFolder({ title: 'LFOs (movement sources)', expanded: false });

  lfos.forEach((l, i) => {
    const f = folder.addFolder({ title: summary(i, l), expanded: false });
    f.addBinding(l, 'enabled', { label: 'on' });
    f.addBinding(l, 'shape', { options: SHAPES });
    f.addBinding(l, 'sync', { options: { free: 'free', 'beat (tempo)': 'beat' } });
    const rate = addCurvedSlider(f, l, 'rate', { curve: 'log', min: 0.01, max: 20, label: 'rate Hz' });
    const division = f.addBinding(l, 'division', { options: DIVISIONS });
    f.addBinding(l, 'phase', { min: 0, max: 1 });
    const width = f.addBinding(l, 'width', { min: 0.01, max: 0.99 });
    f.addBinding(l, 'bipolar');
    const scope = { get value() { return values[i] ?? 0; } };
    f.addBinding(scope, 'value', { label: 'scope', readonly: true, view: 'graph', min: -1, max: 1, interval: 50 });
    addResetButton(f, l, () => lfoDefaults()[i]);

    const update = () => {
      rate.hidden = l.sync !== 'free';
      division.hidden = l.sync !== 'beat';
      width.hidden = l.shape !== 'square';
      f.title = summary(i, l);
    };
    update();
    f.on('change', update);
  });
}
