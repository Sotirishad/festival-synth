// The Video sub-folder of a Media module (shown only while the item on show is an MP4 clip).

import type { FolderApi } from 'tweakpane';
import { addCurvedSlider } from '../../ui/curvedSlider';
import type { MediaParams } from './params';
import type { MediaSource } from './source';
import { CUES } from './video';

/** Adds the folder; returns a function that shows / hides it for the item on show. */
export function addVideoControls(folder: FolderApi, p: MediaParams, source: MediaSource): () => void {
  const v = folder.addFolder({ title: 'Video' });
  const pos = {
    get position() {
      const c = source.clip;
      if (!c) return '';
      const s = Math.min(p.clipStart, p.clipEnd) * c.duration, e = Math.max(p.clipStart, p.clipEnd) * c.duration;
      return `${c.position.toFixed(1)} / ${c.duration.toFixed(1)} s · ${s.toFixed(1)}–${e.toFixed(1)}`;
    },
  };
  v.addBinding(pos, 'position', { readonly: true, interval: 200 });
  v.addBinding(p, 'play');
  addCurvedSlider(v, p, 'speed', { curve: 'log', min: 1 / 16, max: 16 });
  v.addBinding(p, 'loop');
  v.addBinding(p, 'clipStart', { label: 'start', min: 0, max: 1 });
  v.addBinding(p, 'clipEnd', { label: 'end', min: 0, max: 1 });
  v.addBinding(p, 'cue', {
    label: 'cue (jump)',
    options: Object.fromEntries(Array.from({ length: CUES }, (_, i) => [String(i + 1), i + 1])),
  });
  v.addButton({ title: 'restart' }).on('click', () => source.clip?.restart(p));
  const show = () => (v.hidden = !source.clip);
  show();
  return show;
}
