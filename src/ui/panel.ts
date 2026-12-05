// Tweakpane control panel. It reads and writes the central state object directly,
// so every slider is automatically part of presets later.
// Re-ordering modules rebuilds the panel in the new order, keeping open folders and scroll position.

import { Pane, type FolderApi } from 'tweakpane';
import { POST_CHAIN, type Chain } from '../engine/chain';
import type { ModuleParams } from '../engine/types';
import { DEFAULT_ORDER, defaultState, type AppState } from '../state/state';
import { addResetButton } from './resetButton';
import { addFormatFolder } from './formatPanel';
import { addExportFolder } from '../export/exportPanel';
import type { Exporter } from '../export/exporter';
import { addPatchControls } from './patchControls';
import { createPatchDiagram } from './patchDiagram';
import { isTap } from '../modules/common/taps';
import { addAudioFolder } from '../audio/audioPanel';
import type { AudioEngine } from '../audio/engine';
import type { Modulator } from '../mod/apply';
import type { TriggerEngine } from '../mod/triggers';
import { addScenesFolder } from '../scenes/scenesPanel';
import type { SceneEngine } from '../scenes/engine';
import { beginModule, endModule, trackFolder } from '../mod/targets';
import { addProjectFolder } from '../project/projectPanel';
import type { Project } from '../project/project';

type Container = { children: unknown[] };
type FolderLike = { title?: string; expanded?: boolean; children?: unknown[] };

/** Remember which folders are open, by their title path ("Shape A/Transform"). */
function collectExpanded(c: Container, path = '', out = new Map<string, boolean>()) {
  for (const child of c.children as FolderLike[]) {
    if (typeof child.expanded === 'boolean' && child.title) {
      const p = `${path}/${child.title}`;
      out.set(p, child.expanded);
      if (child.children) collectExpanded(child as Container, p, out);
    }
  }
  return out;
}
function restoreExpanded(c: Container, saved: Map<string, boolean>, path = '') {
  for (const child of c.children as FolderLike[]) {
    if (typeof child.expanded === 'boolean' && child.title) {
      const p = `${path}/${child.title}`;
      if (saved.has(p)) child.expanded = saved.get(p)!;
      if (child.children) restoreExpanded(child as Container, saved, p);
    }
  }
}

/** Close every folder (and every sub-folder inside it). */
function collapseAll(c: Container) {
  for (const child of c.children as FolderLike[]) {
    if (typeof child.expanded === 'boolean') child.expanded = false;
    if (child.children) collapseAll(child as Container);
  }
}

export function createPanel(
  state: AppState,
  chain: Chain,
  gpuMax: number,
  exporter: Exporter,
  audio: AudioEngine,
  modulator: Modulator,
  lfoValues: number[],
  triggerEngine: TriggerEngine,
  sceneEngine: () => SceneEngine,
  project: () => Project,
): { refresh(): void; rebuild(): void } {
  let pane: Pane;
  let diagram: { draw(): void; dispose(): void } | undefined;
  let audioUi: { dispose(): void } | undefined;

  function build() {
    pane = new Pane({ title: 'Visual Synth' });
    addProjectFolder(pane, project());

    // Artwork size first: it decides the shape of everything below.
    addFormatFolder(pane, state.format, gpuMax);
    addExportFolder(pane, state.export, exporter);

    const out = pane.addFolder({ title: 'Output' });
    out.addBinding(state.output, 'renderScale', { label: 'render scale', min: 0.25, max: 2, step: 0.25 });
    out.addBinding(state.output, 'paused');
    out.addBinding(state.output, 'showFps', { label: 'show fps' });
    addResetButton(out, state.output, () => defaultState().output);

    // Patch: live diagram + reset.
    const patch = pane.addFolder({ title: 'Patch' });
    diagram = createPatchDiagram(patch.element.querySelector('.tp-fldv_c') ?? patch.element, state);
    patch.addButton({ title: 'reset patch (order + inputs)' }).on('click', () => {
      state.patch.order = [...DEFAULT_ORDER];
      state.patch.inputs = {};
      setTimeout(rebuild, 0);
    });

    // Scenes: saved looks, morph transitions, auto-play, crossfader.
    addScenesFolder(pane, state, sceneEngine(), rebuild);

    // One folder per module, in patch order, then the fixed output stage.
    const allParams = state.modules as unknown as Record<string, ModuleParams>;
    for (const id of [...state.patch.order, ...POST_CHAIN]) {
      const mod = chain.modules.find((m) => m.id === id);
      const params = allParams[id];
      if (!mod || !params) continue;
      const folder: FolderApi = trackFolder(pane.addFolder({ title: mod.label }));
      // Every slider, dropdown and switch of the module (incl. its own "on") becomes a
      // modulation / trigger target.
      beginModule(id, mod.label, params);
      folder.addBinding(params, 'enabled', { label: 'on' });
      if (isTap(id)) addPatchControls(folder, state, id, rebuild);
      mod.addControls(folder, params);
      endModule();
      // Back to this module's starting settings; its on/off switch stays as it is.
      const moduleDefaults = () => (defaultState().modules as unknown as Record<string, ModuleParams>)[id];
      addResetButton(folder, params, moduleDefaults, { keep: ['enabled'] });
    }

    // Audio menu last, under all the video modules.
    audioUi = addAudioFolder(pane, state, audio, modulator, rebuild, lfoValues, triggerEngine);

    pane.on('change', () => diagram?.draw());
  }

  function rebuild() {
    const scroller = pane.element.parentElement;
    const scroll = scroller?.scrollTop ?? 0;
    const expanded = collectExpanded(pane as unknown as Container);
    diagram?.dispose();
    audioUi?.dispose();
    pane.dispose();
    build();
    restoreExpanded(pane as unknown as Container, expanded);
    const newScroller = pane.element.parentElement;
    if (newScroller) newScroller.scrollTop = scroll;
  }

  build();
  // On opening the program every section starts closed; open only what you need.
  // (Re-building after a re-order keeps whatever you had open.)
  collapseAll(pane! as unknown as Container);
  return { refresh: () => pane.refresh(), rebuild };
}
