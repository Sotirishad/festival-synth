// "Triggers (events → jumps)" section inside the Audio menu.

import type { FolderApi } from 'tweakpane';
import type { AppState } from '../state/state';
import { getChoice, getSwitch, getTarget, listChoices, listSwitches, listTargets } from './targets';
import { makeTrigger, type TriggerEngine, type TriggerSettings } from './triggers';
import { MOD_SOURCES, sourceLabel } from './types';

const ACTIONS = {
  'next (dropdown)': 'next', 'previous (dropdown)': 'previous', 'random (dropdown)': 'random',
  'toggle (on/off switch)': 'toggle', 'burst (slider)': 'burst',
};

/** Targets that fit the action: dropdowns, switches or sliders, as { label: path }. */
function targetOptions(action: TriggerSettings['action']): Record<string, string> {
  const list = action === 'toggle' ? listSwitches() : action === 'burst' ? listTargets() : listChoices();
  return Object.fromEntries(list.map((t) => [t.label, t.path]));
}
const targetLabel = (t: TriggerSettings) =>
  (t.action === 'toggle' ? getSwitch(t.target) : t.action === 'burst' ? getTarget(t.target) : getChoice(t.target))?.label ?? t.target;

const titleOf = (t: TriggerSettings) => {
  const when = t.when === 'beat' ? (t.every === 1 ? 'every beat' : `every ${t.every} beats`) : `${sourceLabel(t.source)} > ${t.level.toFixed(2)}`;
  return `${t.enabled ? '' : '(off) '}${when} → ${t.action} · ${targetLabel(t)}${t.chance < 1 ? ` (${Math.round(t.chance * 100)} %)` : ''}`;
};

/** Example triggers so the system can be seen straight away. */
const STARTER: Partial<TriggerSettings>[] = [
  { when: 'beat', every: 4, action: 'next', target: 'shapeA.shape' },
  { when: 'beat', every: 1, action: 'burst', target: 'break.pixelate', amount: 0.5, length: 300 },
  { when: 'rises', source: 'highs', level: 0.6, action: 'toggle', target: 'glitch.enabled' },
];

export function addTriggerFolder(parent: FolderApi, state: AppState, engine: TriggerEngine, rebuild: () => void): void {
  const triggers = state.triggers;
  const folder = parent.addFolder({ title: `Triggers (events → jumps) · ${triggers.length}`, expanded: false });
  const later = () => setTimeout(rebuild, 0);

  folder.addButton({ title: '+ add trigger' }).on('click', () => {
    triggers.push(makeTrigger({ target: getChoice('shapeA.shape') ? 'shapeA.shape' : listChoices()[0]?.path ?? '' }));
    later();
  });
  folder.addButton({ title: 'add starter triggers' }).on('click', () => {
    for (const t of STARTER) triggers.push(makeTrigger(t));
    later();
  });

  const sourceOptions = Object.fromEntries(MOD_SOURCES.map((s) => [sourceLabel(s), s]));
  for (const t of triggers) {
    const f = folder.addFolder({ title: titleOf(t), expanded: true });
    f.addBinding(t, 'enabled', { label: 'on' });
    f.addBinding(t, 'when', { options: { beat: 'beat', 'rises above': 'rises' } });
    const every = f.addBinding(t, 'every', { label: 'every (beats)', options: { 1: 1, 2: 2, 4: 4, 8: 8, 16: 16 } });
    const source = f.addBinding(t, 'source', { options: sourceOptions });
    const level = f.addBinding(t, 'level', { min: 0, max: 1 });
    f.addBinding(t, 'chance', { min: 0, max: 1, step: 0.05 });
    const action = f.addBinding(t, 'action', { options: ACTIONS });
    f.addBinding(t, 'target', { options: targetOptions(t.action) });
    const amount = f.addBinding(t, 'amount', { min: -1, max: 1 });
    const length = f.addBinding(t, 'length', { label: 'length ms', min: 10, max: 4000, step: 10 });
    const live = { get value() { return engine.describe(state, t); } };
    f.addBinding(live, 'value', { label: 'live', readonly: true, interval: 150 });
    f.addButton({ title: 'remove trigger' }).on('click', () => {
      triggers.splice(triggers.indexOf(t), 1);
      later();
    });

    const update = () => {
      every.hidden = t.when !== 'beat';
      source.hidden = level.hidden = t.when !== 'rises';
      amount.hidden = length.hidden = t.action !== 'burst';
      f.title = titleOf(t);
    };
    update();
    f.on('change', update);
    // A new action needs a different target list: pick a fitting target and rebuild.
    action.on('change', () => {
      const opts = Object.values(targetOptions(t.action));
      if (!opts.includes(t.target)) t.target = opts[0] ?? '';
      later();
    });
  }

  if (triggers.length > 0) {
    folder.addButton({ title: 'remove all triggers' }).on('click', () => {
      triggers.length = 0;
      later();
    });
  }
}
