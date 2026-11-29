// Stairs module: posterise / contour / fold whatever image comes in.

import { bindTexture, createProgram, drawFullscreen, includeGlsl } from '../../gl/context';
import type { VideoModule } from '../../engine/types';
import { addCurvedSlider } from '../../ui/curvedSlider';
import { addMixControls, MIX_MODE_INDEX } from '../common/mix';
import mixLib from '../common/mix.glsl?raw';
import { STAIRS_MODE_INDEX, type StairsParams } from './params';
import shaderSrc from './shader.glsl?raw';

const UNIFORMS = [
  'uIn', 'uMode', 'uSteps', 'uPhase', 'uGain', 'uOffset', 'uSmooth', 'uLineWidth',
  'uInvert', 'uLevel', 'uAntiAlias', 'uMixMode', 'uMixAmount',
] as const;

export function createStairs(gl: WebGL2RenderingContext): VideoModule<StairsParams> {
  const program = createProgram(gl, includeGlsl(shaderSrc, { mix: mixLib }));
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  let flowPhase = 0; // own clock: freezes while paused

  return {
    id: 'stairs',
    label: 'Stairs',
    inputs: ['in'],
    render(gl, ctx, p, inputs) {
      flowPhase = (flowPhase + ctx.dt * p.flow) % 1;
      gl.useProgram(program);
      bindTexture(gl, 0, inputs.in, u.uIn);
      gl.uniform1i(u.uMode, STAIRS_MODE_INDEX[p.mode]);
      gl.uniform1f(u.uSteps, p.steps);
      gl.uniform1f(u.uPhase, p.phase - flowPhase);
      gl.uniform1f(u.uGain, p.gain);
      gl.uniform1f(u.uOffset, p.offset);
      gl.uniform1f(u.uSmooth, p.smooth);
      gl.uniform1f(u.uLineWidth, p.lineWidth);
      gl.uniform1f(u.uInvert, p.invert ? 1 : 0);
      gl.uniform1f(u.uLevel, p.level);
      gl.uniform1f(u.uAntiAlias, p.antiAlias ? 1 : 0);
      gl.uniform1i(u.uMixMode, MIX_MODE_INDEX[p.mixMode]);
      gl.uniform1f(u.uMixAmount, p.mixAmount);
      drawFullscreen(gl);
    },
    addControls(folder, p) {
      folder.addBinding(p, 'mode', {
        options: { 'steps (posterise)': 'steps', 'ramps (contour bands)': 'ramps', 'folds (smooth rings)': 'folds', 'lines (contour lines)': 'lines' },
      });
      addCurvedSlider(folder, p, 'steps', { curve: 'log', min: 1, max: 256 });
      folder.addBinding(p, 'phase', { min: 0, max: 1 });
      addCurvedSlider(folder, p, 'flow', { curve: 'signed', max: 60 });
      folder.addBinding(p, 'gain', { min: 0, max: 8 });
      folder.addBinding(p, 'offset', { min: -2, max: 2 });
      folder.addBinding(p, 'smooth', { min: 0, max: 1 });
      addCurvedSlider(folder, p, 'lineWidth', { curve: 'log', min: 0.001, max: 0.5, label: 'line width' });
      folder.addBinding(p, 'antiAlias', { label: 'anti-alias' });

      const out = folder.addFolder({ title: 'Output', expanded: false });
      out.addBinding(p, 'invert');
      out.addBinding(p, 'level', { min: 0, max: 8 });

      addMixControls(folder, p);
    },
  };
}
