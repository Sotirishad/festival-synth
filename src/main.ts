// Entry point: set up WebGL2, the module chain, the control panel, and the render loop.

import { bindTexture, createGL, createProgram, drawFullscreen, resizeCanvas } from './gl/context';
import presentSrc from './gl/present.glsl?raw';
import { createChain } from './engine/chain';
import { createEncoder } from './modules/encoder/module';
import { createGlitch } from './modules/glitch/module';
import { createBreak } from './modules/break/module';
import { createOscillatorPair } from './modules/oscillator/pair';
import { createShape } from './modules/shape/module';
import { createStairs } from './modules/stairs/module';
import { createRibbons } from './modules/ribbons/module';
import { createColorMix } from './modules/colorMix/module';
import { createKeyer } from './modules/keyer/module';
import { createSolarize } from './modules/solarize/module';
import { createTypography } from './modules/typography/module';
import { useFontFiles } from './modules/typography/controls';
import { isFontFile } from './modules/typography/fonts';
import { registerDrop, toast } from './ui/dropFiles';
import { createAppProject } from './project/appProject';
import type { TapId } from './modules/common/taps';
import { createRealMode } from './modules/realMode/module';
import { createMediaSlots } from './modules/media/slots';
import { state } from './state/state';
import { createPanel } from './ui/panel';
import { createFpsCounter } from './ui/fps';
import { createLayout } from './ui/layout';
import { resolveFormat } from './format/format';
import { createExporter } from './export/exporter';
import { createAudioEngine } from './audio/engine';
import { createAnalysis } from './audio/analysis';
import { signals } from './audio/signals';
import { createModulator } from './mod/apply';
import { createLfoEngine } from './mod/lfo';
import { createTriggerEngine, makeTrigger } from './mod/triggers';
import { createSceneEngine, type SceneEngine } from './scenes/engine';
import * as modTargets from './mod/targets';
import { makeRoute, type ModSource } from './mod/types';
import { buildSources } from './mod/types';
import type { FrameContext } from './engine/types';
import type { AppState } from './state/state';

const canvas = document.getElementById('screen') as HTMLCanvasElement;
const gl = createGL(canvas);
gl.bindVertexArray(gl.createVertexArray());

// The renderer draws from `renderModules`: your settings with audio modulation added on top
// (recomputed every frame). `state` itself is never changed by modulation.
let renderModules: AppState['modules'] = state.modules;
let renderPatch: AppState['patch'] = state.patch; // the crossfader can blend in another scene's patch
const renderState = (): AppState => ({ ...state, modules: renderModules, patch: renderPatch });

// Largest side we render in one pass. Capped at 8192 px even on GPUs that allow more, because the
// chain keeps several full-size images in memory. Bigger formats will be exported in tiles (Phase 5).
const gpuMax = Math.min(8192, gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));

const oscPair = createOscillatorPair(gl, () => renderModules);
// Media A / B: your pictures and clips (sets of up to 16). Media A's clip sound feeds "video sound".
const media = createMediaSlots(gl, gpuMax, () => audio, () => panel?.rebuild());
/** "Add suggested sound routes" buttons: add these routes, skipping ones you already have. */
function suggestRoutes(list: readonly (readonly [ModSource, string, number])[]) {
  for (const [source, target, amount] of list) {
    if (!state.mod.routes.some((r) => r.source === source && r.target === target)) state.mod.routes.push(makeRoute({ source, target, amount }));
  }
  panel?.rebuild();
}
const typoHooks = {
  addRoutes: () => suggestRoutes([['lows', 'typography.scale', 0.3], ['beat', 'typography.bounce', 1], ['mids', 'typography.sway', 0.4], ['highs', 'typography.tracking', 0.3]]),
  addBreakRoutes: () => {
    if (!state.triggers.some((t) => t.target === 'typography.pattern')) {
      state.triggers.push(makeTrigger({ action: 'random', target: 'typography.pattern', when: 'beat' }));
    }
    suggestRoutes([['level', 'typography.breakAmount', 1], ['highs', 'typography.scatter', 0.8], ['lows', 'typography.pieceSize', 0.6], ['mids', 'typography.rgbSplit', 0.6]]);
  },
  rebuild: () => panel?.rebuild(),
  tapReady: (id: TapId) => {
    const order = renderPatch.order;
    return renderModules[id].enabled && order.indexOf(id) >= 0 && order.indexOf(id) < order.indexOf('typography');
  },
};
const typography = createTypography(gl, typoHooks);
// Dropped font files go to Typography (and switch it on).
registerDrop('fonts', {
  accepts: isFontFile,
  use: (files) => {
    state.modules.typography.enabled = true;
    void useFontFiles(state.modules.typography, files, typoHooks).then((m) => toast(`Typography: ${m}`));
  },
});
const chain = createChain(gl, [
  ...media.modules,
  ...oscPair.modules,
  createShape(gl, 'shapeA', 'Shape A', oscPair),
  createShape(gl, 'shapeB', 'Shape B', oscPair),
  createStairs(gl),
  createRibbons(gl, oscPair),
  createColorMix(gl),
  typography,
  createKeyer(gl),
  createSolarize(gl, {
    addRoutes: () => suggestRoutes([['lows', 'solarize.amount', 0.7], ['highs', 'solarize.lineWidth', 0.5], ['mids', 'solarize.phase', 0.6]]),
  }),
  createEncoder(gl),
  createBreak(gl),
  createGlitch(gl),
  createRealMode(gl),
]);

const present = createProgram(gl, presentSrc);
const uImage = gl.getUniformLocation(present, 'uImage');

// Before every exported frame: step modulation by that frame's exact time step (0 for stills),
// so LFO motion is included in MP4/GIF exports.
// Export clock for the scene engine: the real clock live, the video's time during video export.
let clockOverride: number | null = null;
let exportClockBase = 0;
const clockNow = () => clockOverride ?? performance.now();

const exporter = createExporter(
  gl, chain, state, gpuMax, () => time, renderState,
  (ctx: FrameContext) => {
    // Video frames: scenes + modulation advance by exactly one frame (stills: dt = 0, nothing moves).
    if (ctx.dt > 0) sceneEngine.update(ctx.dt, signals.beatCount);
    updateModulation(ctx.dt, ctx.dt);
  },
  {
    audioFile: () => audio.file,
    audioSettings: () => state.audio,
    setSignals: (snap) => Object.assign(signals, snap),
    setClock: (ms) => {
      if (ms === null) clockOverride = null;
      else {
        if (clockOverride === null) exportClockBase = performance.now();
        clockOverride = exportClockBase + ms;
      }
    },
    // SVG pictures: draw them sharp at the export size before the first frame.
    // Fonts: the font and every letter are loaded before the first frame.
    beforeRender: async (w, h) => {
      await Promise.all([media.beforeRender(renderModules, w, h), typography.ready(renderModules.typography), typography.ready(state.modules.typography)]);
    },
    // MP4 clips: start at their start point, then decode the exact clip frame for every video frame.
    beginVideo: () => media.beginVideo(),
    beforeFrame: (dt, syncTime) => {
      // Synced to Media A's clip sound: that clip's picture is locked to the soundtrack.
      const file = state.audio.source === 'video' ? audio.file : null;
      return media.beforeFrame(renderModules, dt, syncTime !== null && file ? { file, time: syncTime } : null);
    },
    afterRender: () => media.afterRender(),
  },
);
const audio = createAudioEngine(() => state.audio);
const analysis = createAnalysis();
const modulator = createModulator();
const lfoEngine = createLfoEngine();
const triggerEngine = createTriggerEngine();

/**
 * One modulation step: advance the LFOs by `dt` (picture time: pause freezes them, video export
 * steps them frame by frame), then apply every route on top of your settings. `realDt` drives
 * the routes' smoothing so audio routes keep following the sound while the picture is paused.
 */
function updateModulation(dt: number, realDt: number) {
  lfoEngine.update(state.lfos, dt, signals.bpm, signals.beatCount, state.audio.bpm);
  const sources = buildSources(signals, lfoEngine.values);
  // Triggers: beats / peaks → steps, toggles and bursts.
  triggerEngine.update(state, sources, signals.beatCount, realDt);
  // Routes + bursts → offsets (incl. the scenes crossfade), then the base look (your settings, or
  // the A/B crossfader blend), then the offsets on top, then trigger steps / toggles.
  const offsets = modulator.computeOffsets(state, sources, realDt, triggerEngine.burstOffsets(state));
  const base = sceneEngine.base(offsets.get('scenes.crossfade') ?? 0);
  renderPatch = base.patch;
  const moved = modulator.applyOffsets(state, base.modules, offsets);
  renderModules = triggerEngine.applyOverrides(state, moved);
}
// Scene engine first (it registers the crossfader as a mod target before the panel lists targets).
let panel: { refresh(): void; rebuild(): void } | undefined;
const sceneEngine: SceneEngine = createSceneEngine(state, {
  refresh: () => panel?.refresh(),
  rebuild: () => panel?.rebuild(),
  bpm: () => (signals.bpm > 0 ? signals.bpm : state.audio.bpm),
  now: clockNow,
});
// Projects: save / open everything as one .fsynth file (settings + media).
const project = createAppProject(state, {
  slots: { mediaA: { source: media.sourceA, module: media.modules[0] }, mediaB: { source: media.sourceB, module: media.modules[1] } },
  audio,
  rebuild: () => panel?.rebuild(),
  resetClocks: () => oscPair.reset(),
});
panel = createPanel(state, chain, gpuMax, exporter, audio, modulator, lfoEngine.values, triggerEngine, () => sceneEngine, () => project);
const layout = createLayout(canvas, document.getElementById('trim')!);
const fps = createFpsCounter(document.getElementById('fps')!);

let time = 0;
let lastNow = performance.now();

// Audio analysis runs on its own steady clock (~60× per second), independent of how fast the
// picture renders, so beat detection stays reliable even when a heavy patch slows the preview down.
// It keeps running while the picture is paused. It only fills `signals`; nothing visual reads it directly.
let lastAudioNow = performance.now();
setInterval(() => {
  // While exporting, the exporter feeds the signals (synced video) or holds them still.
  if (exporter.busy) return;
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
  const realDt = Math.min(0.25, (now - lastNow) / 1000);
  const dt = state.output.paused ? 0 : (now - lastNow) / 1000;
  lastNow = now;
  time += dt;

  // Scene transitions / auto-play (real time, on the beat), then LFOs + audio → controls.
  sceneEngine.update(realDt, signals.beatCount);
  updateModulation(dt, realDt);
  // MP4 clip: play / speed / start–end loop, new frames to the GPU.
  media.tick(renderModules, state.output.paused);

  layout.apply(resolveFormat(state.format, gpuMax));
  resizeCanvas(canvas, state.output.renderScale);
  const image = chain.render({ time, dt, width: canvas.width, height: canvas.height }, renderState());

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
if (import.meta.env.DEV) (window as unknown as { synth: unknown }).synth = { state, resetClocks: () => oscPair.reset(), audio: { engine: audio, signals }, modulator, renderState, lfos: lfoEngine, triggers: triggerEngine, targets: modTargets, makeTrigger, makeRoute, scenes: () => sceneEngine, project, media: { a: media.modules[0], b: media.modules[1], sourceA: media.sourceA, sourceB: media.sourceB } };
