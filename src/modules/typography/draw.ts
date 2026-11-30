// Draws the letters as vectors (Canvas 2D, the browser's own text engine) at the size being rendered —
// preview or export — so they stay sharp at 4K and in print. The canvas is a mask, not the final colour:
// red = fill coverage, green = outline coverage. The shader colours and mixes it, so colour changes
// cost nothing. The canvas is only redrawn (and re-uploaded) when something about the letters changed.

import { fonts } from './fonts';
import { layoutText } from './layout';
import type { TypographyParams } from './params';

export interface TextMask {
  readonly texture: WebGLTexture;
  /** Redraw if needed for this frame size and path phase. */
  update(p: TypographyParams, w: number, h: number, phase: number): void;
}

export function createTextMask(gl: WebGL2RenderingContext): TextMask {
  const texture = gl.createTexture()!;
  const canvas = new OffscreenCanvas(1, 1);
  const ctx = canvas.getContext('2d', { alpha: false })!;
  let lastKey = '';

  function upload() {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    // Drawn at the output size: 1 canvas pixel = 1 output pixel, so no mipmaps are needed.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  function draw(p: TypographyParams, w: number, h: number, phase: number) {
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    const L = layoutText(p, w, h, phase);
    if (L.em < 0.5 || !L.glyphs.length) return;

    ctx.font = fonts.css(p.font, p.bold, p.italic, L.em);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic'; // centred on the capitals (y = 0 → caps sit in the middle of the frame)
    ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'lighter'; // fill (red) and outline (green) add up without hiding each other
    ctx.fillStyle = '#ff0000';
    ctx.strokeStyle = '#00ff00';
    ctx.lineWidth = Math.max(0.5, p.outlineWidth * L.em);
    ctx.translate(L.cx, L.cy);
    ctx.rotate(L.angle);
    for (const g of L.glyphs) {
      ctx.save();
      ctx.translate(g.x * L.em, g.y * L.em);
      if (g.angle) ctx.rotate(g.angle);
      const base = L.capHalf * L.em;
      if (p.style !== 'outline') ctx.fillText(g.ch, 0, base);
      if (p.style !== 'fill') ctx.strokeText(g.ch, 0, base);
      ctx.restore();
    }
  }

  return {
    texture,
    update(p, w, h, phase) {
      const key = [
        w, h, phase, fonts.version, p.text, p.font, p.bold, p.italic, p.style, p.outlineWidth, p.size, p.tracking,
        p.leading, p.align, p.x, p.y, p.rotation, p.scale, p.bounce, p.sway, p.path, p.pathAmount, p.pathSize, p.pathTilt,
      ].join('|');
      if (key === lastKey) return;
      lastKey = key;
      draw(p, w, h, phase);
      upload();
    },
  };
}
