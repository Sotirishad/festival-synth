// Save / open projects, like a .psd or .aep: one .fsynth file on your computer.
// Chrome / Edge: a real "Save as" window, and Save (⌘S) writes over the same file.
// Safari / Firefox can't write to a file on disk: Save downloads a fresh copy each time.

import type { AppState } from '../state/state';
import { toast } from '../ui/dropFiles';
import { copyInto, stateFromFile } from './mergeState';
import { PROJECT_EXT, packProject, unpackProject, type ProjectJson, type ProjectMedia } from './projectFile';

/** What the project needs from the rest of the app. */
export interface ProjectHooks {
  /** Files on show in Media A / B, uploaded fonts, the loaded audio file. */
  media(): ProjectMedia;
  /** Put the project's files back; returns messages (e.g. files to load again). */
  restoreMedia(media: ProjectMedia, json: ProjectJson): Promise<string[]>;
  /** After opening: rebuild the panel, restart clocks, start the saved audio source. */
  afterOpen(): void;
}

// File System Access (Chrome / Edge only), not in TypeScript's own types.
interface Writable { write(data: BlobPart): Promise<void>; close(): Promise<void> }
interface Handle { name: string; createWritable(): Promise<Writable>; getFile(): Promise<File> }
type PickerWindow = Window & {
  showSaveFilePicker?(o: object): Promise<Handle>;
  showOpenFilePicker?(o: object): Promise<Handle[]>;
};
const win = window as PickerWindow;
const TYPES = [{ description: 'Festival Synth project', accept: { 'application/zip': [PROJECT_EXT] } }];
const aborted = (e: unknown) => (e as Error)?.name === 'AbortError'; // the user closed the picker

export interface Project {
  /** Pack the media files into the project (bigger file, opens complete anywhere). */
  includeMedia: boolean;
  /** "festival-identity.fsynth · ● unsaved changes" */
  readonly status: string;
  readonly dirty: boolean;
  save(): Promise<void>;
  saveAs(): Promise<void>;
  /** Open from a file (dropped / chosen), or show the "Open" window when none is given. */
  open(file?: File): Promise<void>;
}

export function createProject(state: AppState, hooks: ProjectHooks): Project {
  let handle: Handle | null = null;
  let name = 'untitled' + PROJECT_EXT;
  let named = false; // has the project got a name yet (saved as / opened)?
  let busy = '';
  // What was last saved / opened, to spot unsaved changes. View settings (output) don't count.
  const signature = () => {
    const m = hooks.media();
    const { output: _view, ...rest } = state;
    return JSON.stringify(rest) + [...m.mediaA, ...m.mediaB, ...m.fonts, m.audio].map((f) => f?.name ?? '').join('|');
  };
  let clean = signature();

  async function write(target: Handle | null) {
    busy = 'saving…';
    try {
      const bytes = await packProject(state, hooks.media(), project.includeMedia);
      const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
      if (target) {
        const w = await target.createWritable();
        await w.write(blob);
        await w.close();
        name = target.name;
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      }
      clean = signature();
      toast(`Saved ${name} (${(bytes.length / 1e6).toFixed(1)} MB)`);
    } finally {
      busy = '';
    }
  }

  const project: Project = {
    includeMedia: true,
    get dirty() {
      return signature() !== clean;
    },
    get status() {
      if (busy) return `${name} · ${busy}`;
      return `${name}${project.dirty ? ' · ● unsaved changes' : ' · saved'}`;
    },

    async save() {
      if (handle) return write(handle);
      if (named && !win.showSaveFilePicker) return write(null); // Safari / Firefox: a fresh copy
      return project.saveAs(); // the first save asks for a name
    },

    async saveAs() {
      if (!win.showSaveFilePicker) {
        const typed = prompt('Project name', name.replace(PROJECT_EXT, ''));
        if (!typed) return;
        name = typed.replace(/[\\/:*?"<>|]+/g, '-') + PROJECT_EXT;
        named = true;
        return write(null);
      }
      try {
        handle = await win.showSaveFilePicker({ suggestedName: name, types: TYPES });
      } catch (e) {
        if (aborted(e)) return;
        throw e;
      }
      named = true;
      return write(handle);
    },

    async open(file) {
      if (project.dirty && !confirm('Your current project has unsaved changes. Open another one anyway?')) return;
      let picked: Handle | null = null;
      if (!file) {
        if (!win.showOpenFilePicker) return pickWithInput();
        try {
          [picked] = await win.showOpenFilePicker({ types: TYPES, multiple: false });
        } catch (e) {
          if (aborted(e)) return;
          throw e;
        }
        file = await picked.getFile();
      }
      busy = 'opening…';
      try {
        const opened = await unpackProject(file);
        copyInto(state as unknown as Record<string, unknown>, stateFromFile(opened.json.state) as unknown as Record<string, unknown>);
        const saved = JSON.parse(JSON.stringify(state)) as AppState;
        const notes = await hooks.restoreMedia(opened.media, opened.json);
        // Loading media can switch modules on / reset the item on show: put the saved settings back.
        copyInto(state as unknown as Record<string, unknown>, saved as unknown as Record<string, unknown>);
        handle = picked;
        named = true;
        name = file.name.endsWith(PROJECT_EXT) ? file.name : file.name + PROJECT_EXT;
        hooks.afterOpen();
        clean = signature();
        toast(`Opened ${name}${notes.length ? ` — ${notes.join(' · ')}` : ''}`);
      } catch (e) {
        toast(`Could not open ${file.name}: ${(e as Error).message}`);
        console.error(e);
      } finally {
        busy = '';
      }
    },
  };

  // Safari / Firefox: an ordinary file chooser.
  function pickWithInput() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = PROJECT_EXT;
    input.onchange = () => input.files?.[0] && void project.open(input.files[0]);
    input.click();
  }

  // ⌘S / Ctrl+S = Save, ⇧⌘S = Save as, ⌘O = Open.
  window.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey)) return;
    const k = e.key.toLowerCase();
    if (k === 's') {
      e.preventDefault();
      void (e.shiftKey ? project.saveAs() : project.save());
    } else if (k === 'o') {
      e.preventDefault();
      void project.open();
    }
  });
  // Closing the tab with unsaved work: the browser asks first.
  window.addEventListener('beforeunload', (e) => {
    if (project.dirty) e.preventDefault();
  });
  return project;
}
