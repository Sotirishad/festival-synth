// Shape module. Created twice (Shape A, Shape B). Each can read the oscillators as its H/V inputs.

import { bindTexture, createProgram, drawFullscreen, includeGlsl } from '../../gl/context';
import type { VideoModule } from '../../engine/types';
import { addCurvedSlider } from '../../ui/curvedSlider';
import { addMixControls, MIX_MODE_INDEX } from '../common/mix';
import mixLib from '../common/mix.glsl?raw';
import oscLib from '../common/osc.glsl?raw';
import type { OscReader } from '../oscillator/pair';
import { oscLocations, setOsc } from '../oscillator/uniforms';
import { AXIS_SOURCE_INDEX, SHAPE_INDEX, type ShapeParams } from './params';
import shaderSrc from './shader.glsl?raw';

const UNIFORMS = [
  'uIn', 'uResolution', 'uFmA', 'uFmB', 'uSyncA', 'uSyncB', 'uHSource', 'uVSource', 'uFoldH', 'uFoldV',
  'uCurveH', 'uCurveV', 'uShape', 'uPos', 'uSize', 'uRepeat', 'uAngle', 'uFill', 'uThreshold',
  'uSoftness', 'uInvert', 'uLevel', 'uOffset', 'uMixMode', 'uMixAmount',
] as const;

export function createShape(
  gl: WebGL2RenderingContext,
  id: string,
  label: string,
  oscs: OscReader,
): VideoModule<ShapeParams> {
  const program = createProgram(gl, includeGlsl(shaderSrc, { osc: oscLib, mix: mixLib }));
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  const oscA = oscLocations(gl, program, 'uOscA');
  const oscB = oscLocations(gl, program, 'uOscB');
  let spinAngle = 0; // degrees; own clock, freezes while paused

  return {
    id,
    label,
    inputs: ['in'],
    render(gl, ctx, p, inputs) {
      oscs.tick(ctx);
      spinAngle = (spinAngle + ctx.dt * p.spin) % 360;
      const a = oscs.get('oscA');
      const b = oscs.get('oscB');
      // Only partner-FM carries over into shapes ('input image' FM needs the oscillator's own input).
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
      gl.uniform1i(u.uHSource, AXIS_SOURCE_INDEX[p.hSource]);
      gl.uniform1i(u.uVSource, AXIS_SOURCE_INDEX[p.vSource]);
      gl.uniform1f(u.uFoldH, p.foldH);
      gl.uniform1f(u.uFoldV, p.foldV);
      gl.uniform1f(u.uCurveH, p.curveH);
      gl.uniform1f(u.uCurveV, p.curveV);
      gl.uniform1i(u.uShape, SHAPE_INDEX[p.shape]);
      gl.uniform2f(u.uPos, p.x, p.y);
      gl.uniform2f(u.uSize, p.width * p.scale, p.height * p.scale);
      gl.uniform1f(u.uRepeat, p.repeat);
      gl.uniform1f(u.uAngle, ((p.rotation + spinAngle) * Math.PI) / 180);
      gl.uniform1i(u.uFill, p.fill === 'solid' ? 1 : 0);
      gl.uniform1f(u.uThreshold, p.threshold);
      gl.uniform1f(u.uSoftness, p.softness);
      gl.uniform1f(u.uInvert, p.invert ? 1 : 0);
      gl.uniform1f(u.uLevel, p.level);
      gl.uniform1f(u.uOffset, p.offset);
      gl.uniform1i(u.uMixMode, MIX_MODE_INDEX[p.mixMode]);
      gl.uniform1f(u.uMixAmount, p.mixAmount);
      drawFullscreen(gl);
    },
    addControls(folder, p) {
      folder.addBinding(p, 'shape', {
        options: { 'diamond ◆': 'diamond', 'square ■': 'square', 'cross ✚': 'cross', 'x-lines ◇': 'xlines', 'circle ●': 'circle', 'star ✦': 'star' },
      });
      folder.addBinding(p, 'fill', { options: { gradient: 'gradient', solid: 'solid' } });
      folder.addBinding(p, 'threshold', { min: -2, max: 1 });
      folder.addBinding(p, 'softness', { min: 0, max: 1 });

      const inputs = folder.addFolder({ title: 'Inputs' });
      const src = { 'built-in': 'builtin', 'Oscillator A': 'oscA', 'Oscillator B': 'oscB' };
      inputs.addBinding(p, 'hSource', { label: 'horizontal', options: src });
      inputs.addBinding(p, 'vSource', { label: 'vertical', options: src });

      const t = folder.addFolder({ title: 'Transform' });
      t.addBinding(p, 'x', { min: -1, max: 1 });
      t.addBinding(p, 'y', { min: -1, max: 1 });
      addCurvedSlider(t, p, 'scale', { curve: 'log', min: 0.02, max: 50, label: 'size' });
      addCurvedSlider(t, p, 'width', { curve: 'log', min: 0.01, max: 50 });
      addCurvedSlider(t, p, 'height', { curve: 'log', min: 0.01, max: 50 });
      addCurvedSlider(t, p, 'repeat', { curve: 'log', min: 1, max: 64 });
      t.addBinding(p, 'rotation', { min: -180, max: 180, step: 0.5 });
      addCurvedSlider(t, p, 'spin', { curve: 'signed', max: 720 });

      const axes = folder.addFolder({ title: 'Axes (fold & curve)', expanded: false });
      axes.addBinding(p, 'foldH', { label: 'fold H', min: 1, max: 16 });
      axes.addBinding(p, 'curveH', { label: 'curve H', min: -1, max: 1 });
      axes.addBinding(p, 'foldV', { label: 'fold V', min: 1, max: 16 });
      axes.addBinding(p, 'curveV', { label: 'curve V', min: -1, max: 1 });

      const out = folder.addFolder({ title: 'Output', expanded: false });
      out.addBinding(p, 'invert');
      out.addBinding(p, 'level', { min: 0, max: 8 });
      out.addBinding(p, 'offset', { min: -2, max: 2 });

      addMixControls(folder, p);
    },
  };
}
