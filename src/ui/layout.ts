// Fits the canvas to the artwork's aspect ratio inside the window (dark surround around it),
// and places the dashed trim line when a print format has bleed.

import type { ResolvedFormat } from '../format/format';

const MARGIN = 16; // px of surround kept around the artwork

export function createLayout(canvas: HTMLCanvasElement, trim: HTMLElement) {
  let lastKey = '';

  return {
    /** Call every frame; only touches the page when something changed. */
    apply(r: ResolvedFormat) {
      const vw = window.innerWidth - 2 * MARGIN;
      const vh = window.innerHeight - 2 * MARGIN;
      const key = `${vw}x${vh}|${r.widthPx}x${r.heightPx}|${r.bleedPx}`;
      if (key === lastKey) return;
      lastKey = key;

      const scale = Math.min(vw / r.widthPx, vh / r.heightPx);
      const w = Math.max(1, Math.floor(r.widthPx * scale));
      const h = Math.max(1, Math.floor(r.heightPx * scale));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      // Trim line: inset by the bleed, in the same on-screen scale.
      const inset = r.bleedPx * scale;
      trim.hidden = r.bleedPx <= 0;
      trim.style.width = `${w - 2 * inset}px`;
      trim.style.height = `${h - 2 * inset}px`;
    },
  };
}
