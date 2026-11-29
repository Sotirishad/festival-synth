// Oscillator module. Created in pairs (see pair.ts) so A and B can bend / sync each other.

import { bindTexture, createProgram, drawFullscreen, includeGlsl } from '../../gl/context';
import type { FrameContext, VideoModule } from '../../engine/types';
import { addCurvedSlider } from '../../ui/curvedSlider';
import { addMixControls, MIX_MODE_INDEX } from '../common/mix';
import mixLib from '../common/mix.glsl?raw';
import oscLib from '../common/osc.glsl?raw';
import { FM_SOURCE_INDEX, type OscillatorParams } from './params';
import { oscLocations, setOsc } from './uniforms';
import shaderSrc from './shader.glsl?raw';

/** What an oscillator needs from its pair: shared clock and the partner's settings. */
export interface OscLink {
  tick(ctx: FrameContext): void;
  drift(): number;
  partner(): { params: OscillatorParams; drift: number };
}

export function createOscillator(
  gl: WebGL2RenderingContext,
  id: string,
  label: string,
  link: OscLink,
): VideoModule<OscillatorParams> {
  const program = createProgram(gl, includeGlsl(shaderSrc, { osc: oscLib, mix: mixLib }));
  const loc = (name: string) => gl.getUniformLocation(program, name);
  const self = oscLocations(gl, program, 'uSelf');
  const partner = oscLocations(gl, program, 'uPartner');
  const u = {
    resolution: loc('uResolution'),
    antiAlias: loc('uAntiAlias'),
    input: loc('uIn'),
    fmSource: loc('uFmSource'),
    fm: loc('uFm'),
    sync: loc('uSync'),
    mixMode: loc('uMixMode'),
    mixAmount: loc('uMixAmount'),
  };

  return {
    id,
    label,
    inputs: ['in'],
    render(gl, ctx, p, inputs) {
      link.tick(ctx);
      const other = link.partner();
      gl.useProgram(program);
      bindTexture(gl, 0, inputs.in, u.input);
      gl.uniform2f(u.resolution, ctx.width, ctx.height);
      gl.uniform1f(u.antiAlias, p.antiAlias ? 1 : 0);
      setOsc(gl, self, p, link.drift());
      setOsc(gl, partner, other.params, other.drift);
      gl.uniform1i(u.fmSource, FM_SOURCE_INDEX[p.fmSource]);
      gl.uniform1f(u.fm, p.fm);
      gl.uniform1i(u.sync, p.sync ? 1 : 0);
      gl.uniform1i(u.mixMode, MIX_MODE_INDEX[p.mixMode]);
      gl.uniform1f(u.mixAmount, p.mixAmount);
      drawFullscreen(gl);
    },
    addControls(folder, p) {
      folder.addBinding(p, 'waveform', {
        options: { sine: 'sine', triangle: 'triangle', saw: 'saw', square: 'square' },
      });
      folder.addBinding(p, 'direction', {
        options: { 'horizontal bands': 'horizontal', 'vertical stripes': 'vertical', 'radial rings': 'radial' },
      });
      addCurvedSlider(folder, p, 'freq', { curve: 'log', min: 0.01, max: 4000 });
      folder.addBinding(p, 'fine', { min: -1, max: 1 });
      folder.addBinding(p, 'angle', { min: -180, max: 180, step: 0.5 });
      folder.addBinding(p, 'phase', { min: 0, max: 1 });
      addCurvedSlider(folder, p, 'rate', { curve: 'signed', max: 240 });
      folder.addBinding(p, 'pulseWidth', { label: 'pulse width', min: 0.001, max: 0.999 });
      folder.addBinding(p, 'level', { min: 0, max: 8 });
      folder.addBinding(p, 'offset', { min: -2, max: 2 });
      folder.addBinding(p, 'antiAlias', { label: 'anti-alias' });

      const mod = folder.addFolder({ title: 'Modulation', expanded: false });
      mod.addBinding(p, 'fmSource', { label: 'fm source', options: { 'other oscillator': 'partner', 'input image': 'input' } });
      addCurvedSlider(mod, p, 'fm', { curve: 'signed', max: 64 });
      mod.addBinding(p, 'sync', { label: 'sync to other' });

      addMixControls(folder, p);
    },
  };
}
