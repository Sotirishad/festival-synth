// An MP4 clip as a GPU texture.
// Live: a hidden <video> element plays it; each new frame is uploaded to the GPU. It's muted unless the
// Audio menu's source is "video sound", which takes its sound from this same element (picture + sound stay together).
// Export: the clip is decoded frame by frame with mediabunny at the exact clip time of every exported
// frame, so videos are frame-exact however slow the computer is (never screen-recorded).

import { ALL_FORMATS, BlobSource, CanvasSink, Input, type InputVideoTrack, type WrappedCanvas } from 'mediabunny';
import type { MediaParams } from './params';
import { uploadTexture } from './upload';

export interface VideoClip {
  readonly aspect: number;
  readonly duration: number;
  /** "1920 × 1080 · 12.0 s · 30 fps · avc" */
  readonly info: string;
  /** Live clip time, seconds. */
  readonly position: number;
  /** The live player (its sound is the Audio menu's "video sound"). */
  readonly element: HTMLVideoElement;
  readonly hasAudio: boolean;
  /** Live: play / pause, speed, start–end loop; uploads new frames. */
  tick(p: MediaParams, paused: boolean): void;
  restart(p: MediaParams): void;
  /** Video export: frame 1 = clip start; each call advances by dt × speed and decodes that exact frame. */
  beginExport(): void;
  exportFrame(dt: number, p: MediaParams): Promise<void>;
  /** Synced to the clip's own sound: show exactly clip time t (speed / freeze / cue / loop don't apply). */
  exportFrameAt(t: number): Promise<void>;
  endExport(): void;
  dispose(): void;
}

const EPS = 1e-4; // well under one frame
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const speedOf = (p: MediaParams) => Math.min(16, Math.max(1 / 16, p.speed));

/** Start / end of the playing part, in seconds. */
function range(p: MediaParams, dur: number): [number, number] {
  const s = clamp01(Math.min(p.clipStart, p.clipEnd)) * dur;
  const e = clamp01(Math.max(p.clipStart, p.clipEnd)) * dur;
  return e - s < 0.02 ? [s, Math.min(dur, s + 0.02)] : [s, e];
}

export const CUES = 8;
/** Cue n (1–8) = n-th of 8 equal points across the playing part. */
function cueTime(p: MediaParams, dur: number): number {
  const [s, e] = range(p, dur);
  const n = Math.min(CUES, Math.max(1, Math.round(p.cue)));
  return s + ((n - 1) / CUES) * (e - s);
}

export async function createVideoClip(
  gl: WebGL2RenderingContext,
  file: File,
  texture: WebGLTexture,
  gpuMax: number,
): Promise<VideoClip> {
  // 1. Read the file's info with mediabunny (also used for export decoding).
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  let track: InputVideoTrack | null;
  try {
    track = await input.getPrimaryVideoTrack();
  } catch {
    throw new Error('not a readable MP4 file');
  }
  if (!track) throw new Error('this MP4 has no video track');
  if (!(await track.canDecode())) throw new Error(`this browser can't decode its video codec (${track.codec ?? 'unknown'})`);
  const w = track.displayWidth;
  const h = track.displayHeight;
  if (Math.max(w, h) > gpuMax) throw new Error(`${w} × ${h} is larger than the GPU limit (${gpuMax} px)`);
  const fps = (await track.computePacketStats(120)).averagePacketRate;
  const sink = new CanvasSink(track); // applies the rotation flag, so phone videos come out upright
  const hasAudio = !!(await input.getPrimaryAudioTrack().catch(() => null));

  // 2. The live player.
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true; // the audio engine unmutes it when the source is "video sound"
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  await new Promise<void>((ok, fail) => {
    video.onloadeddata = () => ok();
    video.onerror = () => fail(new Error(`this browser can't play it (${track!.codec ?? 'unknown codec'})`));
  });
  const duration = video.duration || (await track.computeDuration());

  let dirty = true;
  const watch = () => {
    dirty = true;
    video.requestVideoFrameCallback(watch);
  };
  video.requestVideoFrameCallback(watch);
  video.addEventListener('seeked', () => (dirty = true));

  const upload = (src: TexImageSource) => uploadTexture(gl, texture, src);
  upload(video);
  dirty = false;

  let liveCue = -1; // last cue seen live (a change = jump)
  let exportCue = -1;
  let holding = false; // loop off and the end was reached: stay on the last frame
  let exporting = false;

  // 3. Export reader: walks the clip in order and keeps "the last frame starting at or before t".
  let it: AsyncGenerator<WrappedCanvas, void, unknown> | null = null;
  let cur: WrappedCanvas | null = null;
  let next: WrappedCanvas | null = null;
  let ended = false;
  let clipT = 0;
  let first = true;

  async function frameAt(t: number): Promise<WrappedCanvas | null> {
    if (!it || !cur || t + EPS < cur.timestamp) {
      // Start (or jump back, e.g. a loop): find the frame, then read on from there.
      await it?.return();
      cur = (await sink.getCanvas(Math.max(0, t) + EPS)) ?? (await sink.getCanvas(0.0));
      it = sink.canvases(cur ? cur.timestamp + cur.duration / 2 : 0);
      next = null;
      ended = false;
    }
    while (!ended) {
      if (!next) {
        const r = await it.next();
        if (r.done) {
          ended = true;
          break;
        }
        next = r.value;
      }
      if (cur && next.timestamp <= cur.timestamp + EPS) next = null; // already have it
      else if (next.timestamp <= t + EPS) {
        cur = next;
        next = null;
      } else break;
    }
    return cur;
  }

  return {
    aspect: w / h,
    duration,
    info: `${w} × ${h} · ${duration.toFixed(1)} s · ${Math.round(fps * 100) / 100} fps · ${track.codec ?? '?'}`,
    get position() {
      return video.currentTime;
    },
    element: video,
    hasAudio,

    tick(p, paused) {
      if (exporting) return;
      const [s, e] = range(p, duration);
      const rate = speedOf(p);
      if (Math.abs(video.playbackRate - rate) > 1e-3) video.playbackRate = rate;
      const t = video.currentTime;
      if (liveCue !== p.cue) {
        // A new cue (from the panel, a trigger or a scene): jump there. Not on the very first tick.
        if (liveCue !== -1) {
          video.currentTime = cueTime(p, duration);
          holding = false;
        }
        liveCue = p.cue;
      } else if (!video.seeking) {
        if (t < s - 0.05 || t > e + 0.05) {
          video.currentTime = s; // start / end moved past the playhead
          holding = false;
        } else if (t >= e - 0.01 || video.ended) {
          if (p.loop) {
            video.currentTime = s;
            holding = false;
          } else holding = true;
        } else if (!p.loop) holding = false;
      }
      if (p.loop) holding = false;
      const play = p.play && !paused && !holding;
      if (play && video.paused) void video.play().catch(() => {});
      else if (!play && !video.paused) video.pause();
      if (dirty) {
        upload(video);
        dirty = false;
      }
    },

    restart(p) {
      video.currentTime = range(p, duration)[0];
      holding = false;
    },

    beginExport() {
      exporting = true;
      video.pause();
      first = true;
    },

    async exportFrame(dt, p) {
      const [s, e] = range(p, duration);
      if (first) {
        clipT = s;
        exportCue = p.cue;
        first = false;
      } else if (p.cue !== exportCue) {
        clipT = cueTime(p, duration); // jump to the new cue
        exportCue = p.cue;
      } else if (p.play) {
        clipT += dt * speedOf(p);
      }
      if (clipT >= e - EPS) {
        if (p.loop) {
          // Wrap to the start; a hair under the end (rounding) counts as the end.
          let r = (clipT - s) % (e - s);
          if (e - s - r < EPS) r = 0;
          clipT = s + r;
        } else clipT = e - 2 * EPS; // hold the last frame
      }
      if (clipT < s) clipT = s;
      const f = await frameAt(clipT);
      if (f) upload(f.canvas);
    },

    async exportFrameAt(t) {
      const f = await frameAt(Math.min(Math.max(0, t), duration - 2 * EPS));
      if (f) upload(f.canvas);
    },

    endExport() {
      exporting = false;
      void it?.return();
      it = null;
      cur = next = null;
      dirty = true; // back to the live frame
    },

    dispose() {
      exporting = false;
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      void it?.return();
      input.dispose?.();
    },
  };
}
