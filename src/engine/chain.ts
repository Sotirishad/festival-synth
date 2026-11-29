// The rack: runs modules in patch order. Each module draws into its own off-screen
// image, and that image is fed into the next module's 'in' jack.

import { createBlackTexture, createTarget, type RenderTarget } from '../gl/target';
import type { AppState } from '../state/state';
import type { FrameContext, ModuleParams, VideoModule } from './types';

/** Fixed final stages, always after the patch (not patchable). Glitch first, so Real mode's texture lands on top. */
export const POST_CHAIN = ['glitch', 'realMode'];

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

      for (const id of [...state.patch.order, ...POST_CHAIN]) {
        const mod = byId.get(id);
        const params = allParams[id];
        if (!mod || !params?.enabled) continue; // bypassed: signal passes through untouched

        const target = targetFor(id);
        target.resize(ctx.width, ctx.height);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
        gl.viewport(0, 0, ctx.width, ctx.height);
        mod.render(gl, ctx, params, { in: signal });
        signal = target.texture;
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return signal;
    },
  };
}
