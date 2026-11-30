// Renders the whole chain at any size (not the screen size) and reads the pixels back.

import type { Chain } from '../engine/chain';
import type { FrameContext } from '../engine/types';
import { bindTexture, createProgram, drawFullscreen } from '../gl/context';
import presentSrc from '../gl/present.glsl?raw';
import type { AppState } from '../state/state';

export interface FrameRenderer {
  /** Pixels as RGBA, top row first (ready for ImageData / encoders). prepare + draw. */
  render(ctx: FrameContext): Uint8ClampedArray<ArrayBuffer>;
  /** Step scenes / LFOs / modulation to this frame (before anything async, e.g. decoding a video frame). */
  prepare(ctx: FrameContext): void;
  /** Draw the chain and read the pixels back. */
  draw(ctx: FrameContext): Uint8ClampedArray<ArrayBuffer>;
}

/** `renderState` = the state the picture is drawn from (includes audio modulation, so exports match the screen). */
export function createFrameRenderer(
  gl: WebGL2RenderingContext,
  chain: Chain,
  renderState: () => AppState,
  /** Called before each frame is drawn (steps LFOs / modulation by the frame's time step). */
  prepare?: (ctx: FrameContext) => void,
): FrameRenderer {
  const present = createProgram(gl, presentSrc);
  const uImage = gl.getUniformLocation(present, 'uImage');
  const fbo = gl.createFramebuffer()!;
  const tex = gl.createTexture()!;
  let w = 0;
  let h = 0;

  function ensureSize(width: number, height: number) {
    if (width === w && height === h) return;
    w = width;
    h = height;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  }

  const renderer: FrameRenderer = {
    render(ctx) {
      renderer.prepare(ctx);
      return renderer.draw(ctx);
    },
    prepare(ctx) {
      prepare?.(ctx);
    },
    draw(ctx) {
      const image = chain.render(ctx, renderState());
      ensureSize(ctx.width, ctx.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, w, h);
      gl.useProgram(present);
      bindTexture(gl, 0, image, uImage);
      drawFullscreen(gl);

      const raw = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      // WebGL reads bottom row first; flip so the top row comes first.
      const out = new Uint8ClampedArray(raw.length);
      const row = w * 4;
      for (let y = 0; y < h; y++) out.set(raw.subarray((h - 1 - y) * row, (h - y) * row), y * row);
      return out;
    },
  };
  return renderer;
}
