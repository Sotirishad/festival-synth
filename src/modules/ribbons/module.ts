// Ribbons module: window + slice the incoming brightness; D0–D2 bits make flat colours.

import { bindTexture, createProgram, drawFullscreen, includeGlsl } from '../../gl/context';
import type { VideoModule } from '../../engine/types';
import { addCurvedSlider } from '../../ui/curvedSlider';
import { addMixControls, MIX_MODE_INDEX } from '../common/mix';
import mixLib from '../common/mix.glsl?raw';
import oscLib from '../common/osc.glsl?raw';
import type { OscReader } from '../oscillator/pair';
import { oscLocations, setOsc } from '../oscillator/uniforms';
import { BIT_ORDER_INDEX, ENABLE_INDEX, OUTPUT_INDEX, OUTSIDE_INDEX, type RibbonsParams } from './params';
import shaderSrc from './shader.glsl?raw';

const UNIFORMS = [
  'uIn', 'uResolution', 'uFmA', 'uFmB', 'uSyncA', 'uSyncB', 'uOutput', 'uBitOrder', 'uCenter',
  'uSpan', 'uRepeat', 'uSoftness', 'uOutside', 'uEnable', 'uEnableInvert', 'uInvert', 'uLevel',
  'uMixMode', 'uMixAmount',
] as const;

export function createRibbons(gl: WebGL2RenderingContext, oscs: OscReader): VideoModule<RibbonsParams> {
  const program = createProgram(gl, includeGlsl(shaderSrc, { osc: oscLib, mix: mixLib }));
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  const oscA = oscLocations(gl, program, 'uOscA');
  const oscB = oscLocations(gl, program, 'uOscB');
  let sweepPhase = 0; // own clock: freezes while paused

  return {
    id: 'ribbons',
    label: 'Ribbons',
    inputs: ['in'],
    render(gl, ctx, p, inputs) {
      oscs.tick(ctx);
      sweepPhase = (sweepPhase + ctx.dt * p.sweep) % 1;
      const center = p.sweep === 0 ? p.center : (((p.center + sweepPhase) % 1) + 1) % 1;
      const a = oscs.get('oscA');
      const b = oscs.get('oscB');
      const fmOf = (o: typeof a) => (o.params.fmSource === 'partner' ? o.params.fm : 0);

      gl.useProgram(program);
      bindTexture(gl, 0, inputs.in, u.uIn);
      gl.uniform2f(u.uResolution, ctx.width, ctx.height);
      setOsc(gl, oscA, a.params, a.drift);
      setOsc(gl, oscB, b.params, b.drift);
      gl.uniform1f(u.uFmA, fmOf(a));
      gl.uniform1f(u.uFmB, fmOf(b));
      gl.uniform1i(u.uSyncA, a.params.sync ? 1 : 0);
      gl.uniform1i(u.uSyncB, b.params.sync ? 1 : 0);
      gl.uniform1i(u.uOutput, OUTPUT_INDEX[p.output]);
      gl.uniform1i(u.uBitOrder, BIT_ORDER_INDEX[p.bitOrder]);
      gl.uniform1f(u.uCenter, center);
      gl.uniform1f(u.uSpan, p.span);
      gl.uniform1f(u.uRepeat, p.repeat);
      gl.uniform1f(u.uSoftness, p.softness);
      gl.uniform1i(u.uOutside, OUTSIDE_INDEX[p.outside]);
      gl.uniform1i(u.uEnable, ENABLE_INDEX[p.enable]);
      gl.uniform1f(u.uEnableInvert, p.invertEnable ? 1 : 0);
      gl.uniform1f(u.uInvert, p.invert ? 1 : 0);
      gl.uniform1f(u.uLevel, p.level);
      gl.uniform1i(u.uMixMode, MIX_MODE_INDEX[p.mixMode]);
      gl.uniform1f(u.uMixAmount, p.mixAmount);
      drawFullscreen(gl);
    },
    addControls(folder, p) {
      folder.addBinding(p, 'output', {
        options: {
          'ramp up ⟋': 'rampUp', 'ramp down ⟍': 'rampDown', 'key (window)': 'key',
          'D0 bit': 'd0', 'D1 bit': 'd1', 'D2 bit': 'd2', 'bits → RGB (8 colours)': 'bitsRgb',
        },
      });
      folder.addBinding(p, 'bitOrder', {
        label: 'bit order',
        options: { RGB: 'rgb', RBG: 'rbg', GRB: 'grb', GBR: 'gbr', BRG: 'brg', BGR: 'bgr' },
      });
      folder.addBinding(p, 'center', { min: 0, max: 1 });
      addCurvedSlider(folder, p, 'span', { curve: 'log', min: 0.001, max: 2 });
      addCurvedSlider(folder, p, 'sweep', { curve: 'signed', max: 10 });
      addCurvedSlider(folder, p, 'repeat', { curve: 'log', min: 1, max: 64 });
      folder.addBinding(p, 'softness', { min: 0, max: 1 });
      folder.addBinding(p, 'outside', { options: { black: 'black', original: 'original', white: 'white' } });

      const en = folder.addFolder({ title: 'Enable (EN)', expanded: false });
      en.addBinding(p, 'enable', { options: { always: 'always', 'Oscillator A': 'oscA', 'Oscillator B': 'oscB' } });
      en.addBinding(p, 'invertEnable', { label: 'invert (EN̄)' });

      const out = folder.addFolder({ title: 'Output', expanded: false });
      out.addBinding(p, 'invert');
      out.addBinding(p, 'level', { min: 0, max: 8 });

      addMixControls(folder, p);
    },
  };
}
