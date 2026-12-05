// Connects projects to this app: which files belong to a project and how they are put back.

import type { AudioEngine } from '../audio/engine';
import type { MediaSource } from '../modules/media/source';
import { fonts } from '../modules/typography/fonts';
import type { AppState } from '../state/state';
import { registerDrop } from '../ui/dropFiles';
import { createProject, type Project } from './project';
import { PROJECT_EXT, type ProjectMedia } from './projectFile';

interface Slot {
  source: MediaSource;
  module: { loadFiles(files: File[], add: boolean): Promise<string> };
}

export function createAppProject(
  state: AppState,
  deps: { slots: { mediaA: Slot; mediaB: Slot }; audio: AudioEngine; rebuild(): void; resetClocks(): void },
): Project {
  const { slots, audio } = deps;

  const project = createProject(state, {
    media: (): ProjectMedia => ({
      mediaA: slots.mediaA.source.files,
      mediaB: slots.mediaB.source.files,
      fonts: fonts.uploadedFiles(),
      audio: audio.loaded,
    }),

    async restoreMedia(media, json) {
      const missing: string[] = [];
      for (const id of ['mediaA', 'mediaB'] as const) {
        const { source, module } = slots[id];
        if (media[id].length) await module.loadFiles(media[id], false);
        else if (json.mediaIncluded || !json.media[id].length) source.clear();
        else {
          // Saved without media: keep what's loaded if it's the same files, else say what to load.
          const have = source.names;
          const need = json.media[id].filter((n) => !have.includes(n));
          if (need.length) missing.push(`${id === 'mediaA' ? 'Media A' : 'Media B'}: load ${need.join(', ')}`);
        }
      }
      if (media.fonts.length) await fonts.upload(media.fonts);
      else for (const n of json.media.fonts) if (!fonts.find(n.replace(/\.[^.]+$/, ''))) missing.push(`font: load ${n}`);
      if (media.audio) audio.loadFile(media.audio);
      else if (json.media.audio && audio.loaded?.name !== json.media.audio) missing.push(`audio: load ${json.media.audio}`);
      return missing.length ? [`saved without media — ${missing.join(' · ')}`] : [];
    },

    afterOpen() {
      deps.resetClocks();
      // Start the saved sound source. The microphone needs your permission each time: switch it on yourself.
      if (state.audio.source === 'mic') state.audio.source = 'off';
      void audio.setSource(state.audio.source);
      deps.rebuild();
    },
  });

  registerDrop('project', {
    accepts: (f) => f.name.toLowerCase().endsWith(PROJECT_EXT),
    use: (files) => void project.open(files[0]),
  });
  return project;
}
