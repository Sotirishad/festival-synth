// Typography module: live text over everything plugged into it. The letters are drawn as vectors at the
// render size (draw.ts), coloured and mixed on the GPU (shader.glsl). Every control is an ordinary
// slider / dropdown / switch, so routes, LFOs, triggers and scenes can move it.

import { bindTexture, createProgram, drawFullscreen, includeGlsl } from '../../gl/context';
import type { VideoModule } from '../../engine/types';
import { MIX_MODE_INDEX } from '../common/mix';
import mixLib from '../common/mix.glsl?raw';
import { hexToRgb } from '../colorMix/params';
import { addTypographyControls, type TypographyHooks } from './controls';
import { createTextMask } from './draw';
import { fonts } from './fonts';
import type { TypographyParams } from './params';
import shaderSrc from './shader.glsl?raw';

const UNIFORMS = [
  'uIn', 'uMask', 'uFollow', 'uFollowOn', 'uFollowAmount', 'uRowY', 'uFill', 'uOutline', 'uMixMode', 'uMixAmount',
] as const;

export type TypographyModule = VideoModule<TypographyParams> & {
  /** Before an export: the font (and every letter of the text) is loaded, so frame 1 isn't drawn in a fallback. */
  ready(p: TypographyParams): Promise<void>;
};

export function createTypography(gl: WebGL2RenderingContext, hooks: TypographyHooks): TypographyModule {
  const program = createProgram(gl, includeGlsl(shaderSrc, { mix: mixLib }));
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  const mask = createTextMask(gl);
  let phase = 0; // own path clock: freezes while paused
  let requested = '';
  void fonts.preload();

  const fontKey = (p: TypographyParams) => `${p.font}|${p.bold}|${p.italic}|${p.text}`;

  return {
    id: 'typography',
    label: 'Typography',
    inputs: ['in'],
    ready: (p) => fonts.ensure(p.font, p.bold, p.italic, p.text),
    render(gl, ctx, p, inputs) {
      // Ask the browser for the font (and these letters) once; when it arrives the text is redrawn.
      if (fontKey(p) !== requested) {
        requested = fontKey(p);
        void fonts.ensure(p.font, p.bold, p.italic, p.text);
      }
      const moving = p.path === 'wave' || p.path === 'orbit';
      phase = moving ? (phase + ctx.dt * p.pathSpeed) % 1 : phase;
      mask.update(p, ctx.width, ctx.height, phase);

      const followTex = p.path === 'follow' ? inputs[p.followSource] : undefined;
      gl.useProgram(program);
      bindTexture(gl, 0, inputs.in, u.uIn);
      bindTexture(gl, 1, mask.texture, u.uMask);
      bindTexture(gl, 2, followTex ?? inputs.black, u.uFollow);
      gl.uniform1f(u.uFollowOn, followTex ? 1 : 0);
      gl.uniform1f(u.uFollowAmount, p.pathAmount);
      gl.uniform1f(u.uRowY, 0.5 + p.y);
      gl.uniform3fv(u.uFill, hexToRgb(p.fill));
      gl.uniform3fv(u.uOutline, hexToRgb(p.outlineColour));
      gl.uniform1i(u.uMixMode, MIX_MODE_INDEX[p.mixMode]);
      gl.uniform1f(u.uMixAmount, p.mixAmount);
      drawFullscreen(gl);
    },
    addControls(folder, p) {
      addTypographyControls(folder, p, hooks);
    },
  };
}
