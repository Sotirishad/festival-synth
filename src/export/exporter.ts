// Runs an export: works out the real output size, renders, encodes and downloads.

import type { Chain } from '../engine/chain';
import type { FrameContext } from '../engine/types';
import { resolveFormat } from '../format/format';
import type { AppState } from '../state/state';
import { buildPdf } from './pdf';
import { createFrameRenderer } from './renderFrame';
import { encodeImage, jpegWithDpi, pngWithDpi } from './still';
import { ExportCancelled, encodeGif, encodeMp4 } from './video';

export interface Exporter {
  readonly busy: boolean;
  status: string;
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
): Exporter {
  const renderer = createFrameRenderer(gl, chain, renderState, prepare);
  let busy = false;
  let cancelled = false;

  const exporter: Exporter = {
    get busy() {
      return busy;
    },
    status: 'Ready',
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
          const job = {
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
          };
          const bytes = s.type === 'mp4' ? await encodeMp4(job) : await encodeGif(job, s.gifColours);
          const name = fileName(state, f.label, job.width, job.height, s.type);
          download(bytes, name, MIME[s.type]);
          exporter.status = `Saved ${name} (${mb(bytes.length)})`;
        } else {
          const width = Math.round(f.widthPx * fit);
          const height = Math.round(f.heightPx * fit);
          const dpi = state.format.dpi * fit;
          if (fit < 1) note = ` · ${f.label} exported at ${Math.floor(dpi)} dpi (GPU limit ${gpuMax} px)`;
          exporter.status = `Rendering ${width} × ${height}…`;
          await new Promise((r) => setTimeout(r, 0)); // let the panel show the status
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
        exporter.status = e instanceof ExportCancelled ? 'Cancelled' : `Export failed: ${(e as Error).message}`;
        if (!(e instanceof ExportCancelled)) console.error(e);
      } finally {
        busy = false;
      }
    },
  };
  return exporter;
}
