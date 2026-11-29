// Glitch module: block bands that jump sideways.

import { bindTexture, createProgram, drawFullscreen } from '../../gl/context';
import type { VideoModule } from '../../engine/types';
import { addCurvedSlider } from '../../ui/curvedSlider';
import type { GlitchParams } from './params';
import shaderSrc from './shader.glsl?raw';

export function createGlitch(gl: WebGL2RenderingContext): VideoModule<GlitchParams> {
  const program = createProgram(gl, shaderSrc);
  const loc = (n: string) => gl.getUniformLocation(program, n);
  const u = {
    input: loc('uIn'),
    chance: loc('uChance'),
    bandSize: loc('uBandSize'),
    sizeVariation: loc('uSizeVariation'),
    shift: loc('uShift'),
    seed: loc('uSeed'),
  };
  let clock = 0; // own clock: pattern freezes while paused

  return {
    id: 'glitch',
    label: 'Glitch',
    inputs: ['in'],
    render(gl, ctx, p, inputs) {
      clock += ctx.dt;
      gl.useProgram(program);
      bindTexture(gl, 0, inputs.in, u.input);
      gl.uniform1f(u.chance, p.chance);
      gl.uniform1f(u.bandSize, p.bandSize);
      gl.uniform1f(u.sizeVariation, p.sizeVariation);
      gl.uniform1f(u.shift, p.shift);
      gl.uniform1f(u.seed, Math.floor(clock * p.speed) % 1000);
      drawFullscreen(gl);
    },
    addControls(folder, p) {
      folder.addBinding(p, 'chance', { min: 0, max: 1 });
      addCurvedSlider(folder, p, 'bandSize', { curve: 'log', min: 0.002, max: 0.5, label: 'band size' });
      folder.addBinding(p, 'sizeVariation', { label: 'size variation', min: 0, max: 1 });
      folder.addBinding(p, 'shift', { min: 0, max: 1 });
      addCurvedSlider(folder, p, 'speed', { curve: 'log', min: 0.1, max: 60 });
    },
  };
}
