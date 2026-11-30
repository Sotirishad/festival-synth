// One loaded file (JPEG / PNG / SVG / MP4) → its own GPU texture. Everything stays on this computer.
// JPEG / PNG are decoded once (reduced to the GPU limit if huge). SVG is re-drawn at the size it's being
// rendered at, so it stays sharp from the preview up to 8K / print exports. MP4 clips: see video.ts.

import { uploadTexture } from './upload';
import { createVideoClip, type VideoClip } from './video';

export const MEDIA_ACCEPT = '.jpg,.jpeg,.png,.svg,.mp4,image/jpeg,image/png,image/svg+xml,video/mp4';

export type MediaKind = 'raster' | 'svg' | 'video';

/** JPEG / PNG / SVG / MP4 only (no PDF, by design). Returns null for anything else. */
export function mediaKind(f: File): MediaKind | null {
  if (f.type === 'video/mp4' || /\.mp4$/i.test(f.name)) return 'video';
  if (f.type === 'image/svg+xml' || /\.svg$/i.test(f.name)) return 'svg';
  if (/^image\/(jpeg|png)$/.test(f.type) || /\.(jpe?g|png)$/i.test(f.name)) return 'raster';
  return null;
}

export interface MediaItem {
  readonly file: File;
  readonly texture: WebGLTexture;
  /** Width / height. */
  readonly aspect: number;
  /** "logo.svg · SVG 1.50 : 1 (drawn at 2048 × 1365)" etc. */
  readonly status: string;
  /** The MP4 clip, or null for pictures. */
  readonly clip: VideoClip | null;
  /** SVG: ask for a sharper / smaller drawing when the needed size changed a lot (preview, non-blocking). */
  want(longestPx: number): void;
  /** SVG: draw at this size and wait for it (before an export). */
  ensure(longestPx: number): Promise<void>;
  dispose(): void;
}

/** Pixel budget for one SVG drawing (≈ 8192 × 4096). */
const MAX_PIXELS = 32 * 1024 * 1024;

/** The SVG's own size: width/height attributes, else its viewBox, else square. */
async function svgAspect(f: File, img: HTMLImageElement): Promise<number> {
  if (img.naturalWidth > 0 && img.naturalHeight > 0) return img.naturalWidth / img.naturalHeight;
  const vb = /viewBox\s*=\s*["']\s*[-\d.e]+[\s,]+[-\d.e]+[\s,]+([\d.e]+)[\s,]+([\d.e]+)/i.exec(await f.text());
  return vb && +vb[1] > 0 && +vb[2] > 0 ? +vb[1] / +vb[2] : 1;
}

/** Load a file. Throws (with a readable message) if it can't be used. */
export async function createMediaItem(gl: WebGL2RenderingContext, gpuMax: number, f: File): Promise<MediaItem> {
  const kind = mediaKind(f);
  if (!kind) throw new Error('Media takes JPEG, PNG, SVG or MP4 only');
  const texture = gl.createTexture()!;
  const upload = (src: TexImageSource) => uploadTexture(gl, texture, src);
  let disposed = false;
  const base = { file: f, texture, want() {}, async ensure() {} };

  try {
    if (kind === 'video') {
      const clip = await createVideoClip(gl, f, texture, gpuMax);
      return {
        ...base,
        aspect: clip.aspect,
        clip,
        status: `${f.name} · MP4 ${clip.info}${clip.hasAudio ? ' · with sound' : ' · no sound'}`,
        dispose() {
          clip.dispose();
          gl.deleteTexture(texture);
        },
      };
    }

    if (kind === 'raster') {
      let bmp = await createImageBitmap(f, { premultiplyAlpha: 'none' });
      const { width, height } = bmp;
      const fit = Math.min(1, gpuMax / Math.max(width, height));
      if (fit < 1) {
        // Bigger than the GPU can hold: decode again at the largest size that fits.
        bmp.close();
        bmp = await createImageBitmap(f, {
          resizeWidth: Math.round(width * fit),
          resizeHeight: Math.round(height * fit),
          resizeQuality: 'high',
          premultiplyAlpha: 'none',
        });
      }
      upload(bmp);
      bmp.close();
      const type = /png/i.test(f.type) || /\.png$/i.test(f.name) ? 'PNG' : 'JPEG';
      return {
        ...base,
        aspect: width / height,
        clip: null,
        status: `${f.name} · ${type} ${width} × ${height}${fit < 1 ? ` (reduced to ${Math.round(width * fit)} × ${Math.round(height * fit)}, GPU limit)` : ''}`,
        dispose: () => gl.deleteTexture(texture),
      };
    }

    // SVG: drawn into a canvas at the size it appears, in ×√2 steps (so sound moving the scale
    // doesn't redraw every frame). Grows at once; shrinks only when 4× too big.
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.src = url;
    await img.decode();
    const aspect = await svgAspect(f, img);
    const baseStatus = `${f.name} · SVG ${aspect >= 1 ? '' : 'portrait '}${aspect.toFixed(2)} : 1`;
    let size = 0;
    let drawing: Promise<void> | null = null;
    let status = baseStatus;
    const bucket = (px: number) => {
      const max = Math.min(gpuMax, Math.sqrt(MAX_PIXELS * Math.max(aspect, 1 / aspect)));
      const b = Math.pow(Math.SQRT2, Math.ceil(Math.log(Math.max(64, px)) / Math.log(Math.SQRT2)));
      return Math.round(Math.min(max, b));
    };
    const draw = (longest: number): Promise<void> => {
      const w = Math.max(1, Math.round(aspect >= 1 ? longest : longest * aspect));
      const h = Math.max(1, Math.round(aspect >= 1 ? longest / aspect : longest));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
      return Promise.resolve().then(() => {
        if (disposed) return;
        upload(canvas);
        size = longest;
        status = `${baseStatus} (drawn at ${w} × ${h})`;
      });
    };
    await draw(bucket(1024));
    return {
      ...base,
      aspect,
      clip: null,
      get status() {
        return status;
      },
      want(px) {
        if (drawing) return;
        const b = bucket(px);
        if (b > size || b * 4 <= size) drawing = draw(b).finally(() => (drawing = null));
      },
      async ensure(px) {
        if (drawing) await drawing;
        const b = bucket(px);
        if (b !== size) await draw(b);
      },
      dispose() {
        disposed = true;
        URL.revokeObjectURL(url);
        gl.deleteTexture(texture);
      },
    };
  } catch (e) {
    gl.deleteTexture(texture);
    throw e;
  }
}
