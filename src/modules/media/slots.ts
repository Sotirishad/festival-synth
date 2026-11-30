// The two media slots (Media A, Media B): their sources, modules, drag & drop routing and the
// hooks the exporter / render loop need. Media A's clip on show feeds the Audio menu's "video sound".

import type { AudioEngine } from '../../audio/engine';
import type { AppState } from '../../state/state';
import { registerDrop, toast } from '../../ui/dropFiles';
import { createMedia } from './module';
import { mediaBox } from './params';
import { createMediaSource, mediaKind, type MediaSource } from './source';

type SlotId = 'mediaA' | 'mediaB';

export function createMediaSlots(
  gl: WebGL2RenderingContext,
  gpuMax: number,
  audio: () => AudioEngine,
  rebuild: () => void,
) {
  const sourceA = createMediaSource(gl, gpuMax, (clip, file) => audio().setVideo(clip?.element ?? null, file, clip?.hasAudio ?? false));
  const sourceB = createMediaSource(gl, gpuMax);
  const a = createMedia(gl, 'mediaA', 'Media A', sourceA, rebuild);
  const b = createMedia(gl, 'mediaB', 'Media B', sourceB, rebuild);
  const slots: [SlotId, MediaSource, typeof a][] = [['mediaA', sourceA, a], ['mediaB', sourceB, b]];

  // Dropped pictures / clips go to Media B when only its section is open, else to Media A.
  // Several files = a set; Shift = add to the set.
  registerDrop('media', {
    accepts: (f) => mediaKind(f) !== null,
    use: (files, add) => {
      const target = b.isOpen() && !a.isOpen() ? b : a;
      void target.loadFiles(files, add).then((m) => toast(`${target.label}: ${m}${add ? ' (added)' : ''}`));
    },
  });

  return {
    modules: [a, b],
    sourceA,
    sourceB,
    /** Live: show the right item, keep clips playing as their settings say. */
    tick(m: AppState['modules'], paused: boolean) {
      for (const [id, src] of slots) src.tick(m[id], paused);
    },
    /** Before any export: SVGs drawn sharp at the export size. */
    async beforeRender(m: AppState['modules'], w: number, h: number) {
      await Promise.all(slots.map(([id, src]) => {
        const p = m[id];
        const box = mediaBox(p.fit, src.aspect, w / h);
        return src.ensure(Math.max(box[0], box[1]) * h * p.scale);
      }));
    },
    beginVideo() {
      for (const [, src] of slots) src.beginExport();
    },
    /** Each video frame: decode the exact clip frame. `lockTo` = Media A clip locked to its own sound (synced export). */
    async beforeFrame(m: AppState['modules'], dt: number, lockTo: { file: File; time: number } | null) {
      for (const [id, src] of slots) {
        if (!m[id].enabled) continue;
        await src.exportFrame(dt, m[id], (file) => (id === 'mediaA' && lockTo && file === lockTo.file ? lockTo.time : null));
      }
    },
    afterRender() {
      for (const [, src] of slots) src.endExport();
    },
  };
}
