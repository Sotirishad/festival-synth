// Tweakpane control panel. It reads and writes the central state object directly,
// so every slider is automatically part of presets later.

import { Pane } from 'tweakpane';
import type { AppState } from '../state/state';

export function createPanel(state: AppState): Pane {
  const pane = new Pane({ title: 'Visual Synth' });

  const out = pane.addFolder({ title: 'Output' });
  out.addBinding(state.output, 'renderScale', { label: 'render scale', min: 0.25, max: 2, step: 0.25 });
  out.addBinding(state.output, 'paused');
  out.addBinding(state.output, 'showFps', { label: 'show fps' });

  const tp = pane.addFolder({ title: 'Test pattern' });
  tp.addBinding(state.testPattern, 'speed', { min: 0, max: 5 });
  tp.addBinding(state.testPattern, 'scale', { min: 0.5, max: 20 });
  tp.addBinding(state.testPattern, 'hue', { min: 0, max: 1 });

  return pane;
}
