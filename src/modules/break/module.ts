// Break module (fixed stage after the Encoder): pixelate + slice (vertical / horizontal / both), for reactive "break" moments.

import { bindTexture, createProgram, drawFullscreen } from '../../gl/context';
import type { VideoModule } from '../../engine/types';
import { addCurvedSlider } from '../../ui/curvedSlider';
import { SLICE_DIR_INDEX, type BreakParams } from './params';
import shaderSrc from './shader.glsl?raw';

export function createBreak(gl: WebGL2RenderingContext): VideoModule<BreakParams> {
  const program = createProgram(gl, shaderSrc);
  const loc = (n: string) => gl.getUniformLocation(program, n);
  const u = { input: loc('uIn'), res: loc('uResolution'), pixelate: loc('uPixelate'), slice: loc('uSlice'), slices: loc('uSlices'), dir: loc('uSliceDir'), seed: loc('uSeed') };
  let clock = 0; // own clock: the slice pattern freezes while paused

  return {
    id: 'break',
    label: 'Break',
    inputs: ['in'],
    render(gl, ctx, p, inputs) {
      clock += ctx.dt;
      gl.useProgram(program);
      bindTexture(gl, 0, inputs.in, u.input);
      gl.uniform2f(u.res, ctx.width, ctx.height);
      gl.uniform1f(u.pixelate, p.pixelate);
      gl.uniform1f(u.slice, p.slice);
      gl.uniform1f(u.slices, Math.max(1, Math.round(p.slices)));
      gl.uniform1i(u.dir, SLICE_DIR_INDEX[p.sliceDir] ?? 0);
      gl.uniform1f(u.seed, Math.floor(clock * p.sliceSpeed) % 1000);
      drawFullscreen(gl);
    },
    addControls(folder, p) {
      folder.addBinding(p, 'pixelate', { min: 0, max: 1 });
      folder.addBinding(p, 'slice', { min: 0, max: 1 });
      folder.addBinding(p, 'sliceDir', { label: 'direction', options: { vertical: 'vertical', horizontal: 'horizontal', both: 'both' } });
      addCurvedSlider(folder, p, 'slices', { curve: 'log', min: 2, max: 64 });
      addCurvedSlider(folder, p, 'sliceSpeed', { curve: 'log', min: 0.1, max: 60, label: 'slice speed' });
    },
  };
}
