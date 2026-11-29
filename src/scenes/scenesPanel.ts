// "Scenes" section: save looks, go to them with a morph, auto-play, and the A/B crossfader.

import type { Pane } from 'tweakpane';
import type { AppState } from '../state/state';
import type { SceneEngine } from './engine';
import { MAX_SCENES } from './types';

export function addScenesFolder(pane: Pane, state: AppState, engine: SceneEngine, rebuild: () => void): void {
  const sc = state.scenes;
  const folder = pane.addFolder({ title: `Scenes · ${sc.list.length}` });
  const later = () => setTimeout(rebuild, 0);

  folder.addBinding(engine, 'status', { label: 'status', readonly: true, interval: 200 });
  const saveNew = folder.addButton({ title: '+ save current look as new scene' });
  saveNew.disabled = sc.list.length >= MAX_SCENES;
  saveNew.on('click', () => {
    engine.save();
    later();
  });

  for (const s of sc.list) {
    const f = folder.addFolder({ title: s.name, expanded: false });
    f.addBinding(s, 'name');
    f.addButton({ title: 'go to (morph)' }).on('click', () => engine.goTo(s.id));
    f.addButton({ title: 'save current look here' }).on('click', () => engine.save(s.id));
    f.addButton({ title: 'delete scene' }).on('click', () => {
      sc.list.splice(sc.list.indexOf(s), 1);
      if (sc.crossfader.a === s.id) sc.crossfader.a = '';
      if (sc.crossfader.b === s.id) sc.crossfader.b = '';
      later();
    });
    f.on('change', () => (f.title = s.name));
  }

  const tr = folder.addFolder({ title: 'Transition', expanded: false });
  tr.addBinding(sc.transition, 'length', { min: 0, max: 64, step: 0.25 });
  tr.addBinding(sc.transition, 'unit', { options: { beats: 'beats', seconds: 'seconds' } });
  tr.addBinding(sc.transition, 'curve', { options: { 'smooth (ease in-out)': 'smooth', linear: 'linear' } });
  tr.addBinding(sc.transition, 'start', { options: { now: 'now', 'on next beat': 'beat' } });

  const ap = folder.addFolder({ title: 'Auto-play', expanded: false });
  ap.addBinding(sc.autoplay, 'enabled', { label: 'on' });
  ap.addBinding(sc.autoplay, 'everyBars', { label: 'every (bars)', options: { 1: 1, 2: 2, 4: 4, 8: 8, 16: 16 } });
  ap.addBinding(sc.autoplay, 'order', { options: { next: 'next', random: 'random' } });

  const cf = folder.addFolder({ title: 'Crossfader A ⟷ B', expanded: false });
  const names = sc.list.length ? Object.fromEntries(sc.list.map((s) => [s.name, s.id])) : { '(save scenes first)': '' };
  cf.addBinding(sc.crossfader, 'enabled', { label: 'on' });
  cf.addBinding(sc.crossfader, 'a', { label: 'scene A', options: { '–': '', ...names } });
  cf.addBinding(sc.crossfader, 'b', { label: 'scene B', options: { '–': '', ...names } });
  cf.addBinding(sc.crossfader, 'value', { label: 'crossfade', min: 0, max: 1 });

  // Scene names appear in the crossfader lists: rebuild when a name is finished being edited.
  folder.on('change', (ev) => {
    if (ev.last && sc.list.some((s) => s.name === ev.value)) later();
  });
}
