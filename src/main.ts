// Entry point: set up WebGL2, the control panel, and the render loop.

import { createGL, createProgram, drawFullscreen, resizeCanvas } from './gl/context';
import testPatternSrc from './gl/testPattern.glsl?raw';
import { state } from './state/state';
import { createPanel } from './ui/panel';
import { createFpsCounter } from './ui/fps';

const canvas = document.getElementById('screen') as HTMLCanvasElement;
const gl = createGL(canvas);

const program = createProgram(gl, testPatternSrc);
const uniforms = {
  time: gl.getUniformLocation(program, 'uTime'),
  resolution: gl.getUniformLocation(program, 'uResolution'),
  scale: gl.getUniformLocation(program, 'uScale'),
  hue: gl.getUniformLocation(program, 'uHue'),
};
gl.bindVertexArray(gl.createVertexArray());

createPanel(state);
const fps = createFpsCounter(document.getElementById('fps')!);

let time = 0;
let lastNow = performance.now();

function frame(now: number) {
  const dt = (now - lastNow) / 1000;
  lastNow = now;
  if (!state.output.paused) time += dt * state.testPattern.speed;

  resizeCanvas(canvas, state.output.renderScale);
  gl.viewport(0, 0, canvas.width, canvas.height);

  gl.useProgram(program);
  gl.uniform1f(uniforms.time, time);
  gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
  gl.uniform1f(uniforms.scale, state.testPattern.scale);
  gl.uniform1f(uniforms.hue, state.testPattern.hue);
  drawFullscreen(gl);

  fps.tick(now, state.output.showFps);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
