// Entry point: set up WebGL2, the module chain, the control panel, and the render loop.

import { bindTexture, createGL, createProgram, drawFullscreen, resizeCanvas } from './gl/context';
import presentSrc from './gl/present.glsl?raw';
import { createChain } from './engine/chain';
import { createEncoder } from './modules/encoder/module';
import { createGlitch } from './modules/glitch/module';
import { createOscillatorPair } from './modules/oscillator/pair';
import { createShape } from './modules/shape/module';
import { createStairs } from './modules/stairs/module';
import { createRibbons } from './modules/ribbons/module';
import { createColorMix } from './modules/colorMix/module';
import { createKeyer } from './modules/keyer/module';
import { createRealMode } from './modules/realMode/module';
import { state } from './state/state';
import { createPanel } from './ui/panel';
import { createFpsCounter } from './ui/fps';
import { createLayout } from './ui/layout';
import { resolveFormat } from './format/format';
import { createExporter } from './export/exporter';
import { createAudioEngine } from './audio/engine';
import { createAnalysis } from './audio/analysis';
import { signals } from './audio/signals';

const canvas = document.getElementById('screen') as HTMLCanvasElement;
const gl = createGL(canvas);
gl.bindVertexArray(gl.createVertexArray());

const oscPair = createOscillatorPair(gl, () => state.modules);
const chain = createChain(gl, [
  ...oscPair.modules,
  createShape(gl, 'shapeA', 'Shape A', oscPair),
  createShape(gl, 'shapeB', 'Shape B', oscPair),
  createStairs(gl),
  createRibbons(gl, oscPair),
  createColorMix(gl),
  createKeyer(gl),
  createEncoder(gl),
  createGlitch(gl),
  createRealMode(gl),
]);

const present = createProgram(gl, presentSrc);
const uImage = gl.getUniformLocation(present, 'uImage');

// Largest side we render in one pass. Capped at 8192 px even on GPUs that allow more, because the
// chain keeps several full-size images in memory. Bigger formats will be exported in tiles (Phase 4).
const gpuMax = Math.min(8192, gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
const exporter = createExporter(gl, chain, state, gpuMax, () => time);
const audio = createAudioEngine(() => state.audio);
const analysis = createAnalysis();
createPanel(state, chain, gpuMax, exporter, audio);
const layout = createLayout(canvas, document.getElementById('trim')!);
const fps = createFpsCounter(document.getElementById('fps')!);

let time = 0;
let lastNow = performance.now();

// Audio analysis runs on its own steady clock (~60× per second), independent of how fast the
// picture renders, so beat detection stays reliable even when a heavy patch slows the preview down.
// It keeps running while the picture is paused. It only fills `signals`; nothing visual reads it directly.
let lastAudioNow = performance.now();
setInterval(() => {
  const now = performance.now();
  const audioDt = Math.min(0.25, (now - lastAudioNow) / 1000);
  lastAudioNow = now;
  const data = audio.read();
  analysis.update(signals, data?.freq ?? null, data?.time ?? null, audio.sampleRate, audioDt, state.audio);
}, 1000 / 60);

function frame(now: number) {
  // While exporting, the exporter owns the GPU: skip the live preview.
  if (exporter.busy) {
    lastNow = now;
    requestAnimationFrame(frame);
    return;
  }
  const dt = state.output.paused ? 0 : (now - lastNow) / 1000;
  lastNow = now;
  time += dt;

  layout.apply(resolveFormat(state.format, gpuMax));
  resizeCanvas(canvas, state.output.renderScale);
  const image = chain.render({ time, dt, width: canvas.width, height: canvas.height }, state);

  // Show the chain's final image on screen.
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.useProgram(present);
  bindTexture(gl, 0, image, uImage);
  drawFullscreen(gl);

  fps.tick(now, state.output.showFps);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Dev only: lets us inspect/tweak the state from the browser console (window.synth.state),
// and reset the oscillator drift for repeatable test pictures.
if (import.meta.env.DEV) (window as unknown as { synth: unknown }).synth = { state, resetClocks: () => oscPair.reset(), audio: { engine: audio, signals } };
