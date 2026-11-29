// Color mix module: colour the incoming picture with a palette, a rainbow, or an RGB matrix.

import { bindTexture, createProgram, drawFullscreen, includeGlsl } from '../../gl/context';
import type { VideoModule } from '../../engine/types';
import { addCurvedSlider } from '../../ui/curvedSlider';
import { addMixControls, MIX_MODE_INDEX } from '../common/mix';
import mixLib from '../common/mix.glsl?raw';
import { COLOR_MODE_INDEX, hexToRgb, type ColorMixParams } from './params';
import shaderSrc from './shader.glsl?raw';

const UNIFORMS = [
  'uIn', 'uMode', 'uColors', 'uCount', 'uHard', 'uRepeat', 'uShift', 'uKeepBrightness', 'uMatrix',
  'uHue', 'uSat', 'uContrast', 'uBrightness', 'uMixMode', 'uMixAmount',
] as const;

const STOPS = ['c1', 'c2', 'c3', 'c4', 'c5'] as const;

export function createColorMix(gl: WebGL2RenderingContext): VideoModule<ColorMixParams> {
  const program = createProgram(gl, includeGlsl(shaderSrc, { mix: mixLib }));
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  let flowPhase = 0; // own clock: freezes while paused
  const colors = new Float32Array(15);

  return {
    id: 'colorMix',
    label: 'Color mix',
    inputs: ['in'],
    render(gl, ctx, p, inputs) {
      flowPhase = (flowPhase + ctx.dt * p.flow) % 1;
      STOPS.forEach((k, i) => colors.set(hexToRgb(p[k]), i * 3));
      gl.useProgram(program);
      bindTexture(gl, 0, inputs.in, u.uIn);
      gl.uniform1i(u.uMode, COLOR_MODE_INDEX[p.mode]);
      gl.uniform3fv(u.uColors, colors);
      gl.uniform1i(u.uCount, Math.round(Math.min(5, Math.max(2, p.count))));
      gl.uniform1i(u.uHard, p.blend === 'hard' ? 1 : 0);
      gl.uniform1f(u.uRepeat, p.repeat);
      gl.uniform1f(u.uShift, p.shift + flowPhase);
      gl.uniform1f(u.uKeepBrightness, p.keepBrightness ? 1 : 0);
      // Column-major: each column is "how much of input R / G / B goes to output R, G, B".
      gl.uniformMatrix3fv(u.uMatrix, false, [
        p.rFromR, p.gFromR, p.bFromR,
        p.rFromG, p.gFromG, p.bFromG,
        p.rFromB, p.gFromB, p.bFromB,
      ]);
      gl.uniform1f(u.uHue, (p.hue * Math.PI) / 180);
      gl.uniform1f(u.uSat, p.saturation);
      gl.uniform1f(u.uContrast, p.contrast);
      gl.uniform1f(u.uBrightness, p.brightness);
      gl.uniform1i(u.uMixMode, MIX_MODE_INDEX[p.mixMode]);
      gl.uniform1f(u.uMixAmount, p.mixAmount);
      drawFullscreen(gl);
    },
    addControls(folder, p) {
      folder.addBinding(p, 'mode', {
        options: { 'palette (gradient map)': 'palette', rainbow: 'rainbow', 'RGB matrix': 'matrix' },
      });

      const pal = folder.addFolder({ title: 'Palette' });
      pal.addBinding(p, 'count', { label: 'colours', min: 2, max: 5, step: 1 });
      const stops = STOPS.map((k, i) => pal.addBinding(p, k, { label: `colour ${i + 1}`, view: 'color' }));
      pal.addBinding(p, 'blend', { options: { 'smooth gradient': 'smooth', 'hard bands': 'hard' } });

      const cycle = folder.addFolder({ title: 'Cycle' });
      addCurvedSlider(cycle, p, 'repeat', { curve: 'log', min: 1, max: 32 });
      cycle.addBinding(p, 'shift', { min: 0, max: 1 });
      addCurvedSlider(cycle, p, 'flow', { curve: 'signed', max: 10 });
      const keep = cycle.addBinding(p, 'keepBrightness', { label: 'keep brightness' });

      const mat = folder.addFolder({ title: 'RGB matrix', expanded: false });
      for (const out of ['r', 'g', 'b'] as const) {
        for (const src of ['R', 'G', 'B'] as const) {
          const key = `${out}From${src}` as keyof ColorMixParams;
          mat.addBinding(p, key, { label: `${out.toUpperCase()} ← ${src}`, min: -2, max: 2 });
        }
      }

      const fin = folder.addFolder({ title: 'Finishing', expanded: false });
      fin.addBinding(p, 'hue', { min: -180, max: 180 });
      fin.addBinding(p, 'saturation', { min: 0, max: 3 });
      fin.addBinding(p, 'contrast', { min: 0, max: 4 });
      fin.addBinding(p, 'brightness', { min: -1, max: 1 });

      addMixControls(folder, p);

      // Only show what the chosen mode uses.
      const update = () => {
        pal.hidden = p.mode !== 'palette';
        cycle.hidden = p.mode === 'matrix';
        mat.hidden = p.mode !== 'matrix';
        keep.hidden = p.mode !== 'rainbow';
        stops.forEach((b, i) => (b.hidden = i >= p.count));
      };
      update();
      folder.on('change', update);
    },
  };
}
