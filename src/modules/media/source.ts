// A media slot's **set**: up to 16 loaded files (pictures and / or clips), all pre-loaded so switching
// is instant, even on every beat. The `item` setting picks which one is on show.
// A clip that comes on screen starts at its start point (live and in export), like a cut.

import type { MediaParams } from './params';
import { createMediaItem, mediaKind, type MediaItem } from './item';
import type { VideoClip } from './video';

export { MEDIA_ACCEPT, mediaKind } from './item';

export const MAX_ITEMS = 16;
const EMPTY = 'nothing loaded — load JPEG, PNG, SVG or MP4 files (or drop them on the window)';

export interface MediaSource {
  /** The item on show (null = empty set). */
  readonly texture: WebGLTexture | null;
  readonly aspect: number;
  /** "item 2 / 5 · photo.jpg · JPEG 3000 × 2000" (+ any message from the last load). */
  readonly status: string;
  readonly clip: VideoClip | null;
  readonly count: number;
  /** File names, in order. */
  readonly names: string[];
  /** The loaded files, in order (for saving a project). */
  readonly files: File[];
  /** Load files: replace the set, or add to its end. Returns a message for the user. */
  load(files: File[], add: boolean): Promise<string>;
  /** Remove the item on show. */
  removeActive(): void;
  clear(): void;
  want(longestPx: number): void;
  ensure(longestPx: number): Promise<void>;
  /** Live: show the item `p.item`, play its clip as the settings say. */
  tick(p: MediaParams, paused: boolean): void;
  /** Video export (see exporter hooks). `lockedTime` returns a clip time to lock to, or null. */
  beginExport(): void;
  exportFrame(dt: number, p: MediaParams, lockedTime: (file: File) => number | null): Promise<void>;
  endExport(): void;
}

export function createMediaSource(
  gl: WebGL2RenderingContext,
  gpuMax: number,
  /** Called when the clip on show changes (null = none), e.g. so the audio engine can use its sound. */
  onClipChange: (clip: VideoClip | null, file: File | null) => void = () => {},
): MediaSource {
  let items: MediaItem[] = [];
  let active: MediaItem | null = null;
  let note = ''; // message from the last load (errors, limits)
  let token = 0;
  let exporting = false;
  let pendingRestart = false; // export: the clip on show has to start from its start point

  const indexFor = (p: MediaParams) => Math.min(items.length - 1, Math.max(0, Math.round(p.item) - 1));

  /** Put item i on show. A clip coming on starts at its start point. */
  function show(i: number, p: MediaParams | null) {
    const next = items[i] ?? null;
    if (next === active) return;
    const prevClip = active?.clip ?? null;
    prevClip?.element.pause();
    active = next;
    if (active?.clip) {
      if (exporting) pendingRestart = true;
      else if (p) active.clip.restart(p);
    }
    if (prevClip || active?.clip) onClipChange(active?.clip ?? null, active?.clip ? active.file : null);
  }

  function replaceAll(next: MediaItem[]) {
    const old = items;
    items = next;
    active = null;
    if (old.some((it) => it.clip)) onClipChange(null, null);
    old.forEach((it) => it.dispose());
    show(0, null);
  }

  const source: MediaSource = {
    get texture() {
      return active?.texture ?? null;
    },
    get aspect() {
      return active?.aspect ?? 1;
    },
    get status() {
      const s = active ? `item ${items.indexOf(active) + 1} / ${items.length} · ${active.status}` : EMPTY;
      return note ? `${s}\n${note}` : s;
    },
    get clip() {
      return active?.clip ?? null;
    },
    get count() {
      return items.length;
    },
    get names() {
      return items.map((it) => it.file.name);
    },
    get files() {
      return items.map((it) => it.file);
    },

    async load(files, add) {
      const my = ++token;
      const room = MAX_ITEMS - (add ? items.length : 0);
      const usable = files.filter((f) => mediaKind(f));
      const problems: string[] = files.filter((f) => !mediaKind(f)).map((f) => `“${f.name}” isn't JPEG / PNG / SVG / MP4`);
      if (usable.length > room) problems.push(`only ${MAX_ITEMS} files per set — ${usable.length - room} left out`);
      const loaded: MediaItem[] = [];
      for (const f of usable.slice(0, Math.max(0, room))) {
        note = `loading ${f.name}… (${loaded.length + 1} / ${Math.min(usable.length, room)})`;
        try {
          const it = await createMediaItem(gl, gpuMax, f);
          if (my !== token) {
            it.dispose();
            loaded.forEach((x) => x.dispose());
            return '';
          }
          loaded.push(it);
        } catch (e) {
          problems.push(`could not read “${f.name}” (${(e as Error).message})`);
        }
      }
      if (add) {
        items = [...items, ...loaded];
        if (!active) show(0, null);
      } else if (loaded.length) replaceAll(loaded);
      note = problems.join(' · ');
      return loaded.length ? `${loaded.length} file${loaded.length > 1 ? 's' : ''}${note ? ` (${note})` : ''}` : note || 'nothing loaded';
    },

    removeActive() {
      if (!active) return;
      const i = items.indexOf(active);
      const gone = active;
      items = items.filter((it) => it !== gone);
      active = null;
      if (gone.clip) onClipChange(null, null);
      gone.dispose();
      show(Math.min(i, items.length - 1), null);
      note = '';
    },

    clear() {
      token++;
      replaceAll([]);
      note = '';
    },

    want(px) {
      active?.want(px);
    },
    ensure(px) {
      return active?.ensure(px) ?? Promise.resolve();
    },

    tick(p, paused) {
      if (!items.length) return;
      show(indexFor(p), p);
      active?.clip?.tick(p, paused);
    },

    beginExport() {
      exporting = true;
      pendingRestart = true;
    },
    async exportFrame(dt, p, lockedTime) {
      if (!items.length) return;
      show(indexFor(p), null);
      const clip = active?.clip;
      if (!clip) return;
      if (pendingRestart) {
        clip.beginExport(); // its next frame is its start point
        pendingRestart = false;
      }
      const t = lockedTime(active!.file);
      if (t !== null) await clip.exportFrameAt(t);
      else await clip.exportFrame(dt, p);
    },
    endExport() {
      exporting = false;
      items.forEach((it) => it.clip?.endExport());
    },
  };
  return source;
}
