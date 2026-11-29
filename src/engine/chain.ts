// The rack: runs modules in patch order. Each module draws into its own off-screen
// image, and that image is fed into the next module's 'in' jack.
// Later modules can also "tap" any earlier module's output this frame (like patching a cable
// from its output jack): inputs[moduleId]. Only earlier, enabled modules — so no feedback loops.
// state.patch.inputs can also re-route a module's own 'in' jack to black or to such a tap.

import { createBlackTexture, createTarget, type RenderTarget } from '../gl/target';
import type { AppState } from '../state/state';
import type { FrameContext, ModuleParams, VideoModule } from './types';

/**
 * Fixed final stages, always after the patch (not patchable): the Encoder (output stage) first,
 * then Break (pixelate / slice), then Glitch, then Real mode on top — analog dirt happens after encoding, like on the hardware.
 */
export const POST_CHAIN = ['encoder', 'break', 'glitch', 'realMode'];

export interface Chain {
  modules: VideoModule[];
  /** Render all enabled modules; returns the final image. */
  render(ctx: FrameContext, state: AppState): WebGLTexture;
}

export function createChain(gl: WebGL2RenderingContext, modules: VideoModule[]): Chain {
  const byId = new Map(modules.map((m) => [m.id, m]));
  const targets = new Map<string, RenderTarget>();
  const black = createBlackTexture(gl);

  function targetFor(id: string): RenderTarget {
    let t = targets.get(id);
    if (!t) targets.set(id, (t = createTarget(gl)));
    return t;
  }

  return {
    modules,
    render(ctx, state) {
      const allParams = state.modules as unknown as Record<string, ModuleParams>;
      let signal = black;
      const taps: Record<string, WebGLTexture> = {};

      for (const id of [...state.patch.order, ...POST_CHAIN]) {
        const mod = byId.get(id);
        const params = allParams[id];
        if (!mod || !params?.enabled) continue; // bypassed: signal passes through untouched

        const target = targetFor(id);
        target.resize(ctx.width, ctx.height);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
        gl.viewport(0, 0, ctx.width, ctx.height);
        // What plugs into this module's input: the previous module (default), nothing, or an earlier module.
        const sel = (state.patch.inputs as Record<string, string | undefined>)[id] ?? 'chain';
        const input = sel === 'chain' ? signal : sel === 'black' ? black : (taps[sel] ?? black);
        mod.render(gl, ctx, params, { ...taps, black, in: input });
        signal = target.texture;
        taps[id] = signal;
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return signal;
    },
  };
}
