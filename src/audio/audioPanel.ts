// The Audio menu (bottom of the panel): source, file loading, transport, live meters and
// analysis settings. The engine and signals live outside the panel, so rebuilding the panel
// (e.g. when re-ordering the patch) never interrupts the sound.

import type { Pane } from 'tweakpane';
import { addCurvedSlider } from '../ui/curvedSlider';
import { addResetButton } from '../ui/resetButton';
import type { AudioEngine } from './engine';
import { createMeters } from './meters';
import { audioDefaults, type AudioSettings } from './settings';
import { signals } from './signals';
import type { AppState } from '../state/state';
import type { Modulator } from '../mod/apply';
import { addModulationFolder } from '../mod/modPanel';
import { addLfoFolder } from '../mod/lfoPanel';
import { addTriggerFolder } from '../mod/triggerPanel';
import type { TriggerEngine } from '../mod/triggers';

const fileInput = document.createElement('input');
fileInput.type = 'file';
fileInput.accept = 'audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac';

let dropInstalled = false;

export function addAudioFolder(
  pane: Pane,
  state: AppState,
  engine: AudioEngine,
  modulator: Modulator,
  rebuild: () => void,
  lfoValues: number[],
  triggerEngine: TriggerEngine,
): { dispose(): void } {
  const s: AudioSettings = state.audio;
  const folder = pane.addFolder({ title: 'Audio' });

  const sourceBinding = folder.addBinding(s, 'source', {
    options: { off: 'off', microphone: 'mic', 'audio file': 'file', 'test signal': 'test' },
  });
  const loadBtn = folder.addButton({ title: 'load audio file…' });
  const playBtn = folder.addButton({ title: 'play / pause' });
  const loop = folder.addBinding(s, 'loop');
  const volume = folder.addBinding(s, 'volume', { min: 0, max: 1 });
  const bpm = folder.addBinding(s, 'bpm', { label: 'test BPM', min: 40, max: 220, step: 1 });
  const statusBinding = folder.addBinding(engine, 'status', { label: 'status', readonly: true, multiline: true, rows: 2, interval: 250 });

  const meterHost = document.createElement('div');
  meterHost.className = 'audio-meters-wrap';
  const meters = createMeters(meterHost, signals, () => s);

  const bands = folder.addFolder({ title: 'Bands (crossovers)', expanded: false });
  addCurvedSlider(bands, s, 'lowMid', { curve: 'log', min: 40, max: 1000, label: 'low / mid Hz' });
  addCurvedSlider(bands, s, 'midHigh', { curve: 'log', min: 1000, max: 12000, label: 'mid / high Hz' });

  for (const [key, title] of [['lows', 'Lows'], ['mids', 'Mids'], ['highs', 'Highs'], ['level', 'Level']] as const) {
    const f = folder.addFolder({ title, expanded: false });
    f.addBinding(s, `${key}Gain`, { label: 'gain', min: 0, max: 8 });
    addCurvedSlider(f, s, `${key}Attack`, { curve: 'log', min: 1, max: 1000, label: 'attack ms' });
    addCurvedSlider(f, s, `${key}Release`, { curve: 'log', min: 10, max: 3000, label: 'release ms' });
  }
  const beat = folder.addFolder({ title: 'Beat', expanded: false });
  beat.addBinding(s, 'beatSensitivity', { label: 'sensitivity', min: 0, max: 1 });

  // LFOs (movement sources), then the routes from sound / LFOs to any slider (the mod matrix).
  addLfoFolder(folder, state.lfos, lfoValues);
  addModulationFolder(folder, state, modulator, rebuild);
  addTriggerFolder(folder, state, triggerEngine, rebuild);

  // Keep the chosen source; reset everything else (analysis, volume, BPM…). Routes are untouched.
  addResetButton(folder, s, audioDefaults, { keep: ['source'], after: () => engine.apply() });

  // Meters go right under the status line. Inserted only after every row exists, because
  // Tweakpane places new rows by position and would otherwise push the meters to the end.
  statusBinding.element.after(meterHost);

  const update = () => {
    const transport = s.source === 'file' || s.source === 'test';
    loadBtn.hidden = s.source !== 'file';
    playBtn.hidden = !transport;
    loop.hidden = s.source !== 'file';
    volume.hidden = !transport;
    bpm.hidden = s.source !== 'test';
  };
  update();

  sourceBinding.on('change', () => {
    void engine.setSource(s.source);
    update();
  });
  folder.on('change', () => engine.apply());
  playBtn.on('click', () => engine.togglePlay());

  const useFile = (file: File) => {
    engine.loadFile(file);
    s.source = 'file';
    void engine.setSource('file');
    sourceBinding.refresh();
    update();
  };
  loadBtn.on('click', () => fileInput.click());
  fileInput.onchange = () => {
    const f = fileInput.files?.[0];
    if (f) useFile(f);
    fileInput.value = '';
  };

  // Drag & drop an audio file anywhere on the window (installed once).
  currentUseFile = useFile;
  if (!dropInstalled) {
    dropInstalled = true;
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => {
      const f = [...(e.dataTransfer?.files ?? [])].find((x) => x.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(x.name));
      if (!f) return;
      e.preventDefault();
      currentUseFile?.(f);
    });
  }

  return { dispose: () => meters.dispose() };
}

/** The latest panel's file handler (the panel can be rebuilt; drop always uses the current one). */
let currentUseFile: ((f: File) => void) | null = null;
