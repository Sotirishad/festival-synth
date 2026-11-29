// "Modulation" section inside the Audio menu: routes from sound signals to any slider.

import type { FolderApi } from 'tweakpane';
import type { AppState } from '../state/state';
import type { Modulator } from './apply';
import { listTargets, getTarget } from './targets';
import { makeRoute, MOD_SOURCES, sourceLabel, type ModRoute } from './types';

const fmt = (v: number | undefined) =>
  v === undefined ? '–' : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(3);

const titleOf = (r: ModRoute) => `${r.enabled ? '' : '(off) '}${sourceLabel(r.source)} → ${getTarget(r.target)?.label ?? r.target}`;

/** Example routes so the system can be seen and heard straight away. */
const STARTER: Partial<ModRoute>[] = [
  { source: 'lows', target: 'shapeA.scale', amount: 0.1 }, // size moves on a ×10 curve, so small amounts go far
  { source: 'highs', target: 'realMode.noise', amount: 0.5 },
  { source: 'beat', target: 'colorMix.shift', amount: 0.25, smoothing: 120 },
];

export function addModulationFolder(
  parent: FolderApi,
  state: AppState,
  modulator: Modulator,
  rebuild: () => void,
): void {
  const mod = state.mod;
  const folder = parent.addFolder({ title: `Modulation (audio → controls) · ${mod.routes.length}` });
  folder.addBinding(mod, 'master', { label: 'mod amount', min: 0, max: 2 });

  const later = () => setTimeout(rebuild, 0); // rebuild the panel after this click finishes
  folder.addButton({ title: '+ add route' }).on('click', () => {
    mod.routes.push(makeRoute({ target: getTarget('shapeA.scale') ? 'shapeA.scale' : listTargets()[0]?.path ?? '' }));
    later();
  });
  folder.addButton({ title: 'add starter routes' }).on('click', () => {
    for (const r of STARTER) if (getTarget(r.target!)) mod.routes.push(makeRoute(r));
    later();
  });

  // Target dropdown: "Shape A · size" → 'shapeA.scale', in panel order.
  const targetOptions = Object.fromEntries(listTargets().map((t) => [t.label, t.path]));
  const sourceOptions = Object.fromEntries(MOD_SOURCES.map((s) => [sourceLabel(s), s]));

  for (const r of mod.routes) {
    const f = folder.addFolder({ title: titleOf(r), expanded: true });
    f.addBinding(r, 'enabled', { label: 'on' });
    f.addBinding(r, 'source', { options: sourceOptions });
    f.addBinding(r, 'target', { options: targetOptions });
    f.addBinding(r, 'amount', { min: -1, max: 1 });
    f.addBinding(r, 'threshold', { min: 0, max: 0.99 });
    f.addBinding(r, 'curve', { options: { soft: 'soft', linear: 'linear', hard: 'hard' } });
    f.addBinding(r, 'smoothing', { label: 'smoothing ms', min: 0, max: 2000, step: 10 });
    const live = { get value() { return fmt(modulator.live.get(r.id)); } };
    f.addBinding(live, 'value', { label: 'live value', readonly: true, interval: 100 });
    f.addButton({ title: 'remove route' }).on('click', () => {
      mod.routes.splice(mod.routes.indexOf(r), 1);
      later();
    });
    f.on('change', () => (f.title = titleOf(r)));
  }

  if (mod.routes.length > 0) {
    folder.addButton({ title: 'remove all routes' }).on('click', () => {
      mod.routes.length = 0;
      later();
    });
  }
}
