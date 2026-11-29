// Tweakpane control panel. It reads and writes the central state object directly,
// so every slider is automatically part of presets later.

import { Pane } from 'tweakpane';
import { POST_CHAIN, type Chain } from '../engine/chain';
import type { ModuleParams } from '../engine/types';
import { defaultState, type AppState } from '../state/state';
import { addResetButton } from './resetButton';
import { addFormatFolder } from './formatPanel';
import { addExportFolder } from '../export/exportPanel';
import type { Exporter } from '../export/exporter';

export function createPanel(state: AppState, chain: Chain, gpuMax: number, exporter: Exporter): Pane {
  const pane = new Pane({ title: 'Visual Synth' });

  // Artwork size first: it decides the shape of everything below.
  addFormatFolder(pane, state.format, gpuMax);
  addExportFolder(pane, state.export, exporter);

  const out = pane.addFolder({ title: 'Output' });
  out.addBinding(state.output, 'renderScale', { label: 'render scale', min: 0.25, max: 2, step: 0.25 });
  out.addBinding(state.output, 'paused');
  out.addBinding(state.output, 'showFps', { label: 'show fps' });
  addResetButton(out, state.output, () => defaultState().output);

  // One folder per module, in patch order, then the fixed final stages (Real mode).
  // Each has an on/off (bypass) switch.
  const allParams = state.modules as unknown as Record<string, ModuleParams>;
  for (const id of [...state.patch.order, ...POST_CHAIN]) {
    const mod = chain.modules.find((m) => m.id === id);
    const params = allParams[id];
    if (!mod || !params) continue;
    const folder = pane.addFolder({ title: mod.label });
    folder.addBinding(params, 'enabled', { label: 'on' });
    mod.addControls(folder, params);
    // Back to this module's starting settings; its on/off switch stays as it is.
    const moduleDefaults = () => (defaultState().modules as unknown as Record<string, ModuleParams>)[id];
    addResetButton(folder, params, moduleDefaults, { keep: ['enabled'] });
  }

  return pane;
}
