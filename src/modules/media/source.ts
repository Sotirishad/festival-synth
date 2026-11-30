// A picture or clip file (JPEG / PNG / SVG / MP4) → a GPU texture. Everything stays on this computer.
// MP4 clips are handled by video.ts (live player + frame-exact export decoding).
// JPEG / PNG are decoded once (reduced to the GPU limit if huge). SVG is re-drawn at the size
// it's being rendered at, so it stays sharp from the preview up to 8K / print exports.

import type { MediaParams } from './params';
import { uploadTexture } from './upload';
import { createVideoClip, type VideoClip } from './video';

export const MEDIA_ACCEPT = '.jpg,.jpeg,.png,.svg,.mp4,image/jpeg,image/png,image/svg+xml,video/mp4';
const EMPTY = 'nothing loaded — load a JPEG, PNG, SVG or MP4 (or drop one on the window)';

export type MediaKind = 'raster' | 'svg' | 'video';

/** JPEG / PNG / SVG / MP4 only (no PDF, by design). Returns null for anything else. */
export function mediaKind(f: File): MediaKind | null {
  if (f.type === 'video/mp4' || /\.mp4$/i.test(f.name)) return 'video';
  if (f.type === 'image/svg+xml' || /\.svg$/i.test(f.name)) return 'svg';
  if (/^image\/(jpeg|png)$/.test(f.type) || /\.(jpe?g|png)$/i.test(f.name)) return 'raster';
  return null;
}

export interface MediaSource {
  /** The picture on the GPU, or null when nothing is loaded. */
  readonly texture: WebGLTexture | null;
  /** Width / height of the picture. */
  readonly aspect: number;
  /** "logo.svg · SVG 1200 × 800 (drawn at 2400 px)" etc. */
  readonly status: string;
  load(f: File): Promise<void>;
  clear(): void;
  /** SVG: ask for a sharper / smaller drawing when the needed size changed a lot (preview, non-blocking). */
  want(longestPx: number): void;
  /** SVG: draw at this size and wait for it (before an export). */
  ensure(longestPx: number): Promise<void>;
  /** The loaded MP4 clip, or null. */
  readonly clip: VideoClip | null;
  /** Live: keep the clip playing as the settings say (no-op for pictures). */
  tick(p: MediaParams, paused: boolean): void;
}

/** Pixel budget for one SVG drawing (≈ 8192 × 4096). */
const MAX_PIXELS = 32 * 1024 * 1024;

export function createMediaSource(
  gl: WebGL2RenderingContext,
  gpuMax: number,
  /** Called when the clip changes (null = no clip), e.g. so the audio engine can use its sound. */
  onClipChange: (clip: VideoClip | null, file: File | null) => void = () => {},
): MediaSource {
  let texture: WebGLTexture | null = null;
  let aspect = 1;
  let status = EMPTY;
  let clip: VideoClip | null = null;
  let svgImg: HTMLImageElement | null = null;
  let svgUrl: string | null = null;
  let svgSize = 0; // longest side the SVG is currently drawn at
  let drawing: Promise<void> | null = null;
  let token = 0; // bumps on every load / clear, so late drawings of an old file are dropped
  let baseStatus = '';

  function upload(src: TexImageSource) {
    if (!texture) texture = gl.createTexture()!;
    uploadTexture(gl, texture, src);
  }

  function dropClip() {
    if (!clip) return;
    onClipChange(null, null);
    clip.dispose();
    clip = null;
  }

  function dropSvg() {
    if (svgUrl) URL.revokeObjectURL(svgUrl);
    svgUrl = null;
    svgImg = null;
    svgSize = 0;
  }

  /** Size steps of ×√2, so small changes (e.g. sound moving the scale) don't redraw every frame. */
  function bucket(px: number): number {
    const max = Math.min(gpuMax, Math.sqrt(MAX_PIXELS * Math.max(aspect, 1 / aspect)));
    const b = Math.pow(Math.SQRT2, Math.ceil(Math.log(Math.max(64, px)) / Math.log(Math.SQRT2)));
    return Math.round(Math.min(max, b));
  }

  function drawSvg(longest: number): Promise<void> {
    const img = svgImg!;
    const my = token;
    const w = Math.max(1, Math.round(aspect >= 1 ? longest : longest * aspect));
    const h = Math.max(1, Math.round(aspect >= 1 ? longest / aspect : longest));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
    return Promise.resolve().then(() => {
      if (my !== token) return;
      upload(canvas);
      svgSize = longest;
      status = `${baseStatus} (drawn at ${w} × ${h})`;
    });
  }

  /** The SVG's own size: width/height attributes, else its viewBox, else 1000 × 1000. */
  async function svgAspect(f: File, img: HTMLImageElement): Promise<number> {
    if (img.naturalWidth > 0 && img.naturalHeight > 0) return img.naturalWidth / img.naturalHeight;
    const vb = /viewBox\s*=\s*["']\s*[-\d.e]+[\s,]+[-\d.e]+[\s,]+([\d.e]+)[\s,]+([\d.e]+)/i.exec(await f.text());
    return vb && +vb[1] > 0 && +vb[2] > 0 ? +vb[1] / +vb[2] : 1;
  }

  const source: MediaSource = {
    get texture() {
      return texture;
    },
    get aspect() {
      return aspect;
    },
    get status() {
      return status;
    },

    async load(f) {
      const kind = mediaKind(f);
      if (!kind) {
        status = `not loaded: “${f.name}” — Media takes JPEG, PNG, SVG or MP4 only`;
        return;
      }
      const my = ++token;
      status = `loading ${f.name}…`;
      try {
        if (kind === 'video') {
          if (!texture) texture = gl.createTexture()!;
          const c = await createVideoClip(gl, f, texture, gpuMax);
          if (my !== token) return c.dispose();
          dropSvg();
          dropClip();
          clip = c;
          onClipChange(c, f);
          aspect = c.aspect;
          status = `${f.name} · MP4 ${c.info}${c.hasAudio ? ' · with sound' : ' · no sound'}`;
        } else if (kind === 'raster') {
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
          if (my !== token) return bmp.close();
          dropSvg();
          dropClip();
          aspect = width / height;
          upload(bmp);
          bmp.close();
          const type = /png/i.test(f.type) || /\.png$/i.test(f.name) ? 'PNG' : 'JPEG';
          status = `${f.name} · ${type} ${width} × ${height}${fit < 1 ? ` (reduced to ${Math.round(width * fit)} × ${Math.round(height * fit)}, GPU limit)` : ''}`;
        } else {
          const url = URL.createObjectURL(f);
          const img = new Image();
          img.src = url;
          await img.decode();
          const a = await svgAspect(f, img);
          if (my !== token) return URL.revokeObjectURL(url);
          dropSvg();
          dropClip();
          svgUrl = url;
          svgImg = img;
          aspect = a;
          baseStatus = `${f.name} · SVG ${a >= 1 ? '' : 'portrait '}${a.toFixed(2)} : 1`;
          await drawSvg(bucket(1024));
        }
      } catch (e) {
        if (my === token) status = `could not read “${f.name}” (${(e as Error).message})`;
      }
    },

    clear() {
      token++;
      dropSvg();
      dropClip();
      if (texture) gl.deleteTexture(texture);
      texture = null;
      aspect = 1;
      status = EMPTY;
    },

    get clip() {
      return clip;
    },
    tick(p, paused) {
      clip?.tick(p, paused);
    },

    want(longestPx) {
      if (!svgImg || drawing) return;
      const b = bucket(longestPx);
      // Grow at once; shrink only when far too big (saves memory after a big export).
      if (b > svgSize || b * 4 <= svgSize) {
        drawing = drawSvg(b).finally(() => (drawing = null));
      }
    },

    async ensure(longestPx) {
      if (!svgImg) return;
      if (drawing) await drawing;
      const b = bucket(longestPx);
      if (b !== svgSize) await drawSvg(b);
    },
  };
  return source;
}
