// Encoder module: fixed output stage. Each colour channel picks its own source, like
// patching a different cable into the red, green and blue inputs of the hardware.

import { bindTexture, createProgram, drawFullscreen } from '../../gl/context';
import type { ModuleInputs, VideoModule } from '../../engine/types';
import { addCurvedSlider } from '../../ui/curvedSlider';
import { isTap, tapOptions } from '../common/taps';
import type { ChannelSource, EncoderParams } from './params';
import shaderSrc from './shader.glsl?raw';

const UNIFORMS = [
  'uIn', 'uSrcR', 'uSrcG', 'uSrcB', 'uMode', 'uContrast', 'uBrightness', 'uMonochrome',
  'uMasterContrast', 'uMasterBrightness', 'uGamma', 'uSaturation',
] as const;

const modeOf = (s: ChannelSource) => (s === 'in' ? 0 : s === 'inLuma' ? 1 : s === 'off' ? 3 : 2);
const texOf = (s: ChannelSource, inputs: ModuleInputs) => (isTap(s) ? inputs[s] ?? inputs.black : inputs.black);

const SOURCE_OPTIONS = {
  'incoming (same colour)': 'in',
  'incoming brightness': 'inLuma',
  ...tapOptions(),
  'off (switch)': 'off',
};

export function createEncoder(gl: WebGL2RenderingContext): VideoModule<EncoderParams> {
  const program = createProgram(gl, shaderSrc);
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;

  return {
    id: 'encoder',
    label: 'Encoder (output)',
    inputs: ['in'],
    render(gl, _ctx, p, inputs) {
      gl.useProgram(program);
      bindTexture(gl, 0, inputs.in, u.uIn);
      bindTexture(gl, 1, texOf(p.rSource, inputs), u.uSrcR);
      bindTexture(gl, 2, texOf(p.gSource, inputs), u.uSrcG);
      bindTexture(gl, 3, texOf(p.bSource, inputs), u.uSrcB);
      gl.uniform3i(u.uMode, modeOf(p.rSource), modeOf(p.gSource), modeOf(p.bSource));
      gl.uniform3f(u.uContrast, p.rContrast, p.gContrast, p.bContrast);
      gl.uniform3f(u.uBrightness, p.rBrightness, p.gBrightness, p.bBrightness);
      gl.uniform1f(u.uMonochrome, p.monochrome ? 1 : 0);
      gl.uniform1f(u.uMasterContrast, p.contrast);
      gl.uniform1f(u.uMasterBrightness, p.brightness);
      gl.uniform1f(u.uGamma, p.gamma);
      gl.uniform1f(u.uSaturation, p.saturation);
      drawFullscreen(gl);
    },
    addControls(folder, p) {
      for (const [ch, title] of [['r', 'Red'], ['g', 'Green'], ['b', 'Blue']] as const) {
        const f = folder.addFolder({ title, expanded: false });
        f.addBinding(p, `${ch}Source`, { label: 'source', options: SOURCE_OPTIONS });
        f.addBinding(p, `${ch}Contrast`, { label: 'contrast', min: -4, max: 4 });
        f.addBinding(p, `${ch}Brightness`, { label: 'brightness', min: -1, max: 1 });
      }
      const m = folder.addFolder({ title: 'Master' });
      m.addBinding(p, 'monochrome');
      m.addBinding(p, 'contrast', { min: 0, max: 4 });
      m.addBinding(p, 'brightness', { min: -1, max: 1 });
      addCurvedSlider(m, p, 'gamma', { curve: 'log', min: 0.2, max: 5 });
      m.addBinding(p, 'saturation', { min: 0, max: 3 });
    },
  };
}
