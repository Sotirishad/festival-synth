// TEMPORARY proof module: flips the colours of whatever is plugged into 'in'.

import { bindTexture, createProgram, drawFullscreen } from '../../gl/context';
import type { VideoModule } from '../../engine/types';
import type { InvertParams } from './params';
import shaderSrc from './shader.glsl?raw';

export function createInvert(gl: WebGL2RenderingContext): VideoModule<InvertParams> {
  const program = createProgram(gl, shaderSrc);
  const u = {
    input: gl.getUniformLocation(program, 'uIn'),
    amount: gl.getUniformLocation(program, 'uAmount'),
  };

  return {
    id: 'invert',
    label: 'Invert (test)',
    inputs: ['in'],
    render(gl, _ctx, p, inputs) {
      gl.useProgram(program);
      bindTexture(gl, 0, inputs.in, u.input);
      gl.uniform1f(u.amount, p.amount);
      drawFullscreen(gl);
    },
    addControls(folder, p) {
      folder.addBinding(p, 'amount', { min: 0, max: 1 });
    },
  };
}
