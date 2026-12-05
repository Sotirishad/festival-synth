// MP4 quality and size: how hard H.264 may compress, and the largest size the browser can encode.
// Chrome encodes at a fixed quality (QP: lower = sharper, bigger file) and uses as many Mbps as the
// picture needs. Browsers without that mode (e.g. Safari) get a fixed bitrate instead.

import { QUALITY_HIGH, Quality, canEncodeVideo } from 'mediabunny';
import type { Mp4Quality } from './settings';

/** Per level: fixed-quality QP, and the fallback bitrate at 4K 30 fps (scaled for other sizes / fps). */
const LEVELS: Record<Exclude<Mp4Quality, 'standard'>, { qp: number; mbps4k: number }> = {
  high: { qp: 16, mbps4k: 40 },
  max: { qp: 10, mbps4k: 80 },
};

export function mp4Quality(level: Mp4Quality, width: number, height: number, fps: number): Quality {
  if (level === 'standard') return QUALITY_HIGH; // the library's own preset (QP 22, ≈ 23 Mbps at 4K)
  const l = LEVELS[level] ?? LEVELS.high;
  const pixels = (width * height) / (3840 * 2160);
  const bitrate = Math.max(1e6, Math.round(l.mbps4k * 1e6 * pixels ** 0.95 * (fps / 30)));
  return new Quality({ quantizer: l.qp, bitrate });
}

export interface Mp4Size {
  width: number;
  height: number;
  /** True if the requested size was too big for the encoder and was made smaller. */
  shrunk: boolean;
  /** False if not even a small size works (no H.264 encoder at all). */
  ok: boolean;
}

const even = (n: number) => Math.max(2, n - (n % 2));

/** The requested size if the encoder accepts it, else the largest smaller size (same shape) it does. */
export async function fitMp4(width: number, height: number, fps: number, level: Mp4Quality): Promise<Mp4Size> {
  let w = even(width);
  let h = even(height);
  for (let i = 0; i < 40; i++) {
    const ok = await canEncodeVideo('avc', { width: w, height: h, quality: mp4Quality(level, w, h, fps) }).catch(() => false);
    if (ok) return { width: w, height: h, shrunk: i > 0, ok: true };
    w = even(Math.round(w * 0.9));
    h = even(Math.round(h * 0.9));
    if (Math.max(w, h) < 64) break;
  }
  return { width: even(width), height: even(height), shrunk: false, ok: false };
}

// The panel asks every half second: answer from a cache, checking new sizes in the background.
const cache = new Map<string, Mp4Size | 'checking'>();

export function fitMp4Cached(width: number, height: number, fps: number, level: Mp4Quality): Mp4Size | null {
  const key = `${width}x${height}@${fps}:${level}`;
  const hit = cache.get(key);
  if (hit === 'checking') return null;
  if (hit) return hit;
  cache.set(key, 'checking');
  void fitMp4(width, height, fps, level).then((r) => cache.set(key, r));
  return null;
}
