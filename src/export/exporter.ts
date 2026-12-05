// Runs an export: works out the real output size, renders, encodes and downloads.

import type { Chain } from '../engine/chain';
import type { FrameContext } from '../engine/types';
import { resolveFormat } from '../format/format';
import type { AppState } from '../state/state';
import { buildPdf } from './pdf';
import { createFrameRenderer } from './renderFrame';
import { encodeImage, jpegWithDpi, pngWithDpi } from './still';
import { ExportCancelled, encodeGif, encodeMp4, type VideoJob } from './video';
import { fitMp4, fitMp4Cached, mp4Quality } from './mp4Size';
import { AnalysisCancelled, analyseFile, type SignalSnapshot } from '../audio/offline';
import type { AudioSettings } from '../audio/settings';

/** What the exporter needs from the rest of the app for audio-synced video. */
export interface SyncHooks {
  audioFile(): File | null;
  audioSettings(): AudioSettings;
  /** Feed the analysed signals for this video frame (replaces the live ones). */
  setSignals(snap: SignalSnapshot): void;
  /** Video time in ms for the scene engine (null = back to the real clock). */
  setClock(ms: number | null): void;
  /** Before rendering at the export size (e.g. draw SVG pictures sharp at that size). */
  beforeRender?(width: number, height: number): Promise<void>;
  /** Video export only: once before frame 1 (e.g. put a clip at its start point). */
  beginVideo?(): void;
  /** Video export only: before each frame is drawn, after modulation (e.g. decode that clip frame). */
  /** syncTime = position in the audio (s) in audio-synced exports, else null. */
  beforeFrame?(dt: number, syncTime: number | null): Promise<void>;
  /** After any export, also when cancelled or failed (e.g. resume the live clip). */
  afterRender?(): void;
}

/** Copy part of an AudioBuffer (seconds). */
function sliceBuffer(b: AudioBuffer, from: number, to: number): AudioBuffer {
  const start = Math.floor(from * b.sampleRate);
  const length = Math.max(1, Math.floor(to * b.sampleRate) - start);
  const out = new AudioBuffer({ length, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate });
  for (let c = 0; c < b.numberOfChannels; c++) out.copyToChannel(b.getChannelData(c).subarray(start, start + length), c);
  return out;
}

export interface Exporter {
  readonly busy: boolean;
  /** Name of the audio file loaded in the Audio menu (for synced video), or null. */
  readonly audioFileName: string | null;
  status: string;
  /** MP4 / GIF: the size the video will have, for the panel (MP4: as the encoder accepts it). */
  readonly videoSize: string;
  run(): Promise<void>;
  cancel(): void;
}

const MIME = { png: 'image/png', jpeg: 'image/jpeg', pdf: 'application/pdf', mp4: 'video/mp4', gif: 'image/gif' };

function fileName(state: AppState, label: string, w: number, h: number, ext: string): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
  const name = label.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  return `festival-synth_${name}-${state.format.orientation}_${w}x${h}_${stamp}.${ext}`;
}

function download(bytes: Uint8Array, name: string, mime: string) {
  const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mime });
  // Dev only: lets automated checks inspect the last exported file.
  if (import.meta.env.DEV) (window as unknown as { __lastExport: unknown }).__lastExport = { blob, name };
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const mb = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

export function createExporter(
  gl: WebGL2RenderingContext,
  chain: Chain,
  state: AppState,
  gpuMax: number,
  getTime: () => number,
  /** State with audio modulation applied (what's on screen). */
  renderState: () => AppState = () => state,
  prepare?: (ctx: FrameContext) => void,
  sync?: SyncHooks,
): Exporter {
  const renderer = createFrameRenderer(gl, chain, renderState, prepare);
  let busy = false;
  let cancelled = false;

  const exporter: Exporter = {
    get busy() {
      return busy;
    },
    get audioFileName() {
      return sync?.audioFile()?.name ?? null;
    },
    status: 'Ready',
    get videoSize() {
      const s = state.export;
      const f = resolveFormat(state.format, Infinity);
      const fit = Math.min(1, gpuMax / Math.max(f.widthPx, f.heightPx));
      const scale = fit * (s.type === 'mp4' ? s.mp4Scale : s.gifScale);
      const w = Math.max(2, Math.round(f.widthPx * scale));
      const h = Math.max(2, Math.round(f.heightPx * scale));
      const dpiNote = f.isPrint ? ` (${f.label} at ${state.format.dpi} dpi)` : ' (dpi doesn’t change video size)';
      if (s.type !== 'mp4') return `${w} × ${h} px${dpiNote}`;
      const r = fitMp4Cached(w, h, s.mp4Fps, s.mp4Quality);
      if (!r) return `${w} × ${h} px — checking…`;
      if (!r.ok) return `${w} × ${h} px — this browser can’t encode H.264 video`;
      const size = `${r.width} × ${r.height} px · ${s.mp4Fps} fps · ${s.mp4Quality} quality`;
      return r.shrunk ? `${size}\n(${w} × ${h} is too big for H.264 — made smaller)` : `${size}${dpiNote}`;
    },
    cancel() {
      cancelled = true;
    },
    async run() {
      if (busy) return;
      busy = true;
      cancelled = false;
      const s = state.export;
      const f = resolveFormat(state.format, Infinity); // true size, before any GPU limit
      const longest = Math.max(f.widthPx, f.heightPx);
      const fit = Math.min(1, gpuMax / longest);
      let note = '';
      try {
        if (s.type === 'mp4' || s.type === 'gif') {
          const scale = fit * (s.type === 'mp4' ? s.mp4Scale : s.gifScale);
          const fps = s.type === 'mp4' ? s.mp4Fps : s.gifFps;
          const job: VideoJob = {
            renderer,
            width: Math.max(2, Math.round(f.widthPx * scale)),
            height: Math.max(2, Math.round(f.heightPx * scale)),
            fps,
            duration: s.duration,
            startTime: getTime(),
            onProgress: (done: number, total: number) => {
              exporter.status = `Rendering frame ${done} / ${total}…`;
            },
            isCancelled: () => cancelled,
            // Scene transitions / auto-play follow the video's own time.
            onFrame: (_i, t) => sync?.setClock(t * 1000),
          };

          if (s.type === 'mp4') {
            // The largest size H.264 accepts (e.g. A4 at 1200 dpi is far too big), at the chosen quality.
            const fitted = await fitMp4(job.width, job.height, fps, s.mp4Quality);
            if (fitted.shrunk) note = ` · made smaller: ${job.width} × ${job.height} is too big for H.264`;
            job.width = fitted.width;
            job.height = fitted.height;
            job.quality = mp4Quality(s.mp4Quality, job.width, job.height, fps);
          }
          await sync?.beforeRender?.(job.width, job.height);
          sync?.beginVideo?.();
          let syncFrom: number | null = null; // set below for audio-synced exports
          let frameNo = 0;
          if (sync?.beforeFrame) {
            job.beforeDraw = (dt) => sync.beforeFrame!(dt, syncFrom === null ? null : syncFrom + frameNo++ * dt);
          }
          let withSound = false;
          if (s.audioSync) {
            const file = sync?.audioFile();
            if (!file) throw new Error('Nothing to sync to: choose Audio → source “audio file” (and load one) or “video sound” (an MP4 with sound in Media A), or untick “sync to audio”.');
            exporter.status = 'Analysing audio… 0 %';
            const an = await analyseFile(file, sync!.audioSettings(), (p) => {
              exporter.status = `Analysing audio… ${Math.round(p * 100)} %`;
            }, () => cancelled);
            const total = an.buffer.duration;
            const from = Math.min(Math.max(0, s.syncFrom), Math.max(0, total - 0.1));
            const to = s.syncTo > from ? Math.min(s.syncTo, total) : total;
            // The analyser looks at the last ~85 ms; look half of that ahead so each frame is centred on its moment.
            const lookahead = 2048 / an.buffer.sampleRate;
            job.duration = to - from;
            syncFrom = from;
            job.onFrame = (_i, t) => {
              sync!.setClock(t * 1000);
              sync!.setSignals(an.at(from + t + lookahead));
            };
            if (s.type === 'mp4' && s.withSoundtrack) {
              job.soundtrack = sliceBuffer(an.buffer, from, to);
              withSound = true;
            }
          }

          const bytes = s.type === 'mp4' ? await encodeMp4(job) : await encodeGif(job, s.gifColours);
          const name = fileName(state, f.label, job.width, job.height, s.type);
          download(bytes, name, MIME[s.type]);
          exporter.status = `Saved ${name} (${mb(bytes.length)})${withSound ? ' with soundtrack' : ''}${note}`;
        } else {
          const width = Math.round(f.widthPx * fit);
          const height = Math.round(f.heightPx * fit);
          const dpi = state.format.dpi * fit;
          if (fit < 1) note = ` · ${f.label} exported at ${Math.floor(dpi)} dpi (GPU limit ${gpuMax} px)`;
          exporter.status = `Rendering ${width} × ${height}…`;
          await new Promise((r) => setTimeout(r, 0)); // let the panel show the status
          await sync?.beforeRender?.(width, height);
          const pixels = renderer.render({ time: getTime(), dt: 0, width, height });

          let bytes: Uint8Array;
          if (s.type === 'png') {
            bytes = pngWithDpi(await encodeImage(pixels, width, height, 'image/png'), dpi);
          } else {
            const jpg = jpegWithDpi(await encodeImage(pixels, width, height, 'image/jpeg', s.quality), dpi);
            const bleed = f.isPrint ? state.format.bleedMm : 0;
            bytes = s.type === 'jpeg'
              ? jpg
              : buildPdf({
                  jpeg: jpg,
                  widthPx: width,
                  heightPx: height,
                  pageWidthMm: f.widthMm + 2 * bleed,
                  pageHeightMm: f.heightMm + 2 * bleed,
                  bleedMm: bleed,
                });
          }
          const name = fileName(state, f.label, width, height, s.type === 'jpeg' ? 'jpg' : s.type);
          download(bytes, name, MIME[s.type]);
          exporter.status = `Saved ${name} (${mb(bytes.length)})${note}`;
        }
      } catch (e) {
        const stopped = e instanceof ExportCancelled || e instanceof AnalysisCancelled;
        exporter.status = stopped ? 'Cancelled' : `Export failed: ${(e as Error).message}`;
        if (!stopped) console.error(e);
      } finally {
        sync?.afterRender?.();
        sync?.setClock(null);
        busy = false;
      }
    },
  };
  return exporter;
}
