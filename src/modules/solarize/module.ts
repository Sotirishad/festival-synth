// Solarize module: the darkroom Sabattier effect on everything plugged into it.
// Every control is an ordinary slider / dropdown / switch, so routes, LFOs, triggers and scenes can move it.

import { bindTexture, createProgram, drawFullscreen, includeGlsl } from '../../gl/context';
import type { VideoModule } from '../../engine/types';
import { addCurvedSlider } from '../../ui/curvedSlider';
import { addMixControls, MIX_MODE_INDEX } from '../common/mix';
import mixLib from '../common/mix.glsl?raw';
import { hexToRgb } from '../colorMix/params';
import { COLOUR_INDEX, LINES_INDEX, type SolarizeParams } from './params';
import { addPresetControls } from './presets';
import shaderSrc from './shader.glsl?raw';

const UNIFORMS = [
  'uIn', 'uResolution', 'uThreshold', 'uAmount', 'uFolds', 'uPhase', 'uSoft', 'uPerChannel',
  'uLineMode', 'uLineColour', 'uLineWidth', 'uGlow', 'uLineStrength',
  'uColourMode', 'uShadow', 'uHighlight', 'uContrast', 'uBrightness', 'uNegative', 'uMixMode', 'uMixAmount',
  'uColours', 'uColourCount', 'uBands', 'uHueShift', 'uHueRange', 'uSat',
] as const;
const GRADIENT_KEYS = ['colour1', 'colour2', 'colour3', 'colour4', 'colour5'] as const;

export interface SolarizeHooks {
  /** Add the suggested sound routes (lows → amount, highs → line width, mids → phase) to the mod matrix. */
  addRoutes(): void;
}

export function createSolarize(gl: WebGL2RenderingContext, hooks: SolarizeHooks): VideoModule<SolarizeParams> {
  const program = createProgram(gl, includeGlsl(shaderSrc, { mix: mixLib }));
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  let driftPhase = 0; // own clock: freezes while paused

  return {
    id: 'solarize',
    label: 'Solarize',
    inputs: ['in'],
    render(gl, ctx, p, inputs) {
      driftPhase = (driftPhase + ctx.dt * p.drift) % 1;
      gl.useProgram(program);
      bindTexture(gl, 0, inputs.in, u.uIn);
      gl.uniform2f(u.uResolution, ctx.width, ctx.height);
      gl.uniform1f(u.uThreshold, p.threshold);
      gl.uniform1f(u.uAmount, p.amount);
      gl.uniform1f(u.uFolds, Math.max(0.05, p.folds));
      gl.uniform1f(u.uPhase, p.phase + driftPhase);
      gl.uniform1f(u.uSoft, p.softness);
      gl.uniform1f(u.uPerChannel, p.perChannel ? 1 : 0);
      gl.uniform1i(u.uLineMode, LINES_INDEX[p.lines]);
      gl.uniform3fv(u.uLineColour, hexToRgb(p.lineColour));
      gl.uniform1f(u.uLineWidth, p.lineWidth);
      gl.uniform1f(u.uGlow, p.glow);
      gl.uniform1f(u.uLineStrength, p.lineStrength);
      gl.uniform1i(u.uColourMode, COLOUR_INDEX[p.colourMode]);
      gl.uniform3fv(u.uShadow, hexToRgb(p.shadow));
      gl.uniform3fv(u.uHighlight, hexToRgb(p.highlight));
      gl.uniform3fv(u.uColours, GRADIENT_KEYS.flatMap((k) => [...hexToRgb(p[k])]));
      gl.uniform1f(u.uColourCount, p.colourCount);
      gl.uniform1f(u.uBands, p.bands ? 1 : 0);
      gl.uniform1f(u.uHueShift, p.hueShift);
      gl.uniform1f(u.uHueRange, p.hueRange);
      gl.uniform1f(u.uSat, p.saturation);
      gl.uniform1f(u.uContrast, p.contrast);
      gl.uniform1f(u.uBrightness, p.brightness);
      gl.uniform1f(u.uNegative, p.negative ? 1 : 0);
      gl.uniform1i(u.uMixMode, MIX_MODE_INDEX[p.mixMode]);
      gl.uniform1f(u.uMixAmount, p.mixAmount);
      drawFullscreen(gl);
    },
    addControls(folder, p) {
      addPresetControls(folder, p, hooks.addRoutes);

      const c = folder.addFolder({ title: 'Curve' });
      c.addBinding(p, 'threshold', { min: 0, max: 1 });
      c.addBinding(p, 'amount', { min: 0, max: 1 });
      c.addBinding(p, 'folds', { min: 1, max: 8 });
      c.addBinding(p, 'phase', { min: 0, max: 1 });
      addCurvedSlider(c, p, 'drift', { curve: 'signed', max: 8, label: 'drift /s' });
      c.addBinding(p, 'softness', { min: 0, max: 1 });
      c.addBinding(p, 'perChannel', { label: 'per channel' });

      const l = folder.addFolder({ title: 'Mackie lines' });
      l.addBinding(p, 'lines', {
        options: { off: 'off', 'white halo': 'white', 'black line': 'black', colour: 'colour' },
      });
      const lineColour = l.addBinding(p, 'lineColour', { label: 'line colour', view: 'color' });
      addCurvedSlider(l, p, 'lineWidth', { curve: 'log', min: 0.0005, max: 0.05, label: 'width' });
      l.addBinding(p, 'glow', { min: 0, max: 1 });
      l.addBinding(p, 'lineStrength', { label: 'strength', min: 0, max: 1 });

      const k = folder.addFolder({ title: 'Colour' });
      k.addBinding(p, 'colourMode', {
        label: 'mode',
        options: {
          'mono (silver print)': 'mono', 'keep colours': 'keep', duotone: 'duotone',
          'multi-colour': 'gradient', 'spectrum (rainbow)': 'spectrum',
        },
      });
      const shadow = k.addBinding(p, 'shadow', { view: 'color' });
      const highlight = k.addBinding(p, 'highlight', { view: 'color' });
      const count = k.addBinding(p, 'colourCount', { label: 'colours', min: 2, max: 5, step: 1 });
      const swatches = GRADIENT_KEYS.map((key, i) => k.addBinding(p, key, { label: `colour ${i + 1}`, view: 'color' }));
      const bands = k.addBinding(p, 'bands');
      const hueShift = k.addBinding(p, 'hueShift', { label: 'hue shift', min: 0, max: 1 });
      const hueRange = addCurvedSlider(k, p, 'hueRange', { curve: 'log', min: 0.1, max: 8, label: 'hue range' });
      const sat = k.addBinding(p, 'saturation', { min: 0, max: 1 });
      k.addBinding(p, 'contrast', { min: 0, max: 4 });
      k.addBinding(p, 'brightness', { min: -1, max: 1 });
      k.addBinding(p, 'negative');

      addMixControls(folder, p);

      const update = () => {
        lineColour.hidden = p.lines !== 'colour';
        shadow.hidden = highlight.hidden = p.colourMode !== 'duotone';
        const grad = p.colourMode === 'gradient';
        count.hidden = bands.hidden = !grad;
        swatches.forEach((s, i) => (s.hidden = !grad || i >= Math.round(p.colourCount)));
        hueShift.hidden = hueRange.hidden = sat.hidden = p.colourMode !== 'spectrum';
      };
      update();
      folder.on('change', update);
    },
  };
}
