// Keyer module: cut the incoming picture into a background, using a key from any picture.

import { bindTexture, createProgram, drawFullscreen, includeGlsl } from '../../gl/context';
import type { ModuleInputs, VideoModule } from '../../engine/types';
import { addMixControls, MIX_MODE_INDEX } from '../common/mix';
import mixLib from '../common/mix.glsl?raw';
import { hexToRgb } from '../colorMix/params';
import { isTap, tapOptions as makeTapOptions } from '../common/taps';
import { KEY_MODE_INDEX, type KeyerParams } from './params';
import shaderSrc from './shader.glsl?raw';

const UNIFORMS = [
  'uIn', 'uBg', 'uKeyTex', 'uBgUseTex', 'uBgColour', 'uKeyUseTex', 'uKeyConst', 'uKeyMode',
  'uKeyColour', 'uThreshold', 'uSoftness', 'uInvertKey', 'uView', 'uMixMode', 'uMixAmount',
] as const;

const tapOptions = makeTapOptions(['keyer']);

export function createKeyer(gl: WebGL2RenderingContext): VideoModule<KeyerParams> {
  const program = createProgram(gl, includeGlsl(shaderSrc, { mix: mixLib }));
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;

  /** Background as a picture (tap) or a flat colour. */
  function background(p: KeyerParams, inputs: ModuleInputs): { tex?: WebGLTexture; colour: [number, number, number] } {
    if (isTap(p.background)) return { tex: inputs[p.background] ?? inputs.black, colour: [0, 0, 0] };
    if (p.background === 'white') return { colour: [1, 1, 1] };
    if (p.background === 'colour') return { colour: hexToRgb(p.bgColour) };
    return { colour: [0, 0, 0] };
  }

  return {
    id: 'keyer',
    label: 'Keyer',
    inputs: ['in'],
    render(gl, _ctx, p, inputs) {
      const bg = background(p, inputs);
      let keyTex: WebGLTexture | undefined;
      let keyConst: [number, number, number] = [0, 0, 0];
      if (p.keySource === 'foreground') keyTex = inputs.in;
      else if (p.keySource === 'background') {
        keyTex = bg.tex;
        keyConst = bg.colour;
      } else keyTex = inputs[p.keySource] ?? inputs.black;

      gl.useProgram(program);
      bindTexture(gl, 0, inputs.in, u.uIn);
      bindTexture(gl, 1, bg.tex ?? inputs.black, u.uBg);
      bindTexture(gl, 2, keyTex ?? inputs.black, u.uKeyTex);
      gl.uniform1i(u.uBgUseTex, bg.tex ? 1 : 0);
      gl.uniform3fv(u.uBgColour, bg.colour);
      gl.uniform1i(u.uKeyUseTex, keyTex ? 1 : 0);
      gl.uniform3fv(u.uKeyConst, keyConst);
      gl.uniform1i(u.uKeyMode, KEY_MODE_INDEX[p.keyMode]);
      gl.uniform3fv(u.uKeyColour, hexToRgb(p.keyColour));
      gl.uniform1f(u.uThreshold, p.threshold);
      gl.uniform1f(u.uSoftness, p.softness);
      gl.uniform1f(u.uInvertKey, p.invertKey ? 1 : 0);
      gl.uniform1i(u.uView, p.view === 'matte' ? 1 : 0);
      gl.uniform1i(u.uMixMode, MIX_MODE_INDEX[p.mixMode]);
      gl.uniform1f(u.uMixAmount, p.mixAmount);
      drawFullscreen(gl);
    },
    addControls(folder, p) {
      folder.addBinding(p, 'view', { options: { composite: 'composite', 'key matte (black/white)': 'matte' } });
      folder.addBinding(p, 'threshold', { min: 0, max: 1 });
      folder.addBinding(p, 'softness', { min: 0, max: 1 });
      folder.addBinding(p, 'invertKey', { label: 'invert key' });

      const layers = folder.addFolder({ title: 'Layers' });
      layers.addBinding(p, 'background', {
        options: { black: 'black', white: 'white', 'colour (picker)': 'colour', ...tapOptions },
      });
      const bgColour = layers.addBinding(p, 'bgColour', { label: 'bg colour', view: 'color' });

      const key = folder.addFolder({ title: 'Key' });
      key.addBinding(p, 'keySource', {
        label: 'key from',
        options: { 'foreground (incoming)': 'foreground', background: 'background', ...tapOptions },
      });
      key.addBinding(p, 'keyMode', {
        label: 'key mode',
        options: { brightness: 'brightness', red: 'red', green: 'green', blue: 'blue', 'colour (chroma key)': 'colour' },
      });
      const keyColour = key.addBinding(p, 'keyColour', { label: 'key colour', view: 'color' });

      addMixControls(folder, p);

      const update = () => {
        bgColour.hidden = p.background !== 'colour';
        keyColour.hidden = p.keyMode !== 'colour';
      };
      update();
      folder.on('change', update);
    },
  };
}
