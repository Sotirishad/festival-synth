// Real mode module: analog artefacts as the final stage of the chain.

import { bindTexture, createProgram, drawFullscreen } from '../../gl/context';
import type { VideoModule } from '../../engine/types';
import { addCurvedSlider } from '../../ui/curvedSlider';
import type { RealModeParams } from './params';
import shaderSrc from './shader.glsl?raw';

const UNIFORMS = [
  'uIn', 'uResolution', 'uAmount', 'uLines', 'uScanlines', 'uSmear', 'uRing', 'uRingSpacing',
  'uRingDecay', 'uChromaShift', 'uChromaBleed', 'uJitter', 'uJitterSeed', 'uFlag',
  'uHShift', 'uRollPos', 'uNoise', 'uNoiseSeed', 'uStreaks',
] as const;

export function createRealMode(gl: WebGL2RenderingContext): VideoModule<RealModeParams> {
  const program = createProgram(gl, shaderSrc);
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  let clock = 0; // own clock: random parts freeze while paused
  let roll = 0;

  return {
    id: 'realMode',
    label: 'Real mode',
    inputs: ['in'],
    render(gl, ctx, p, inputs) {
      clock += ctx.dt;
      roll = (roll + ctx.dt * p.vRoll * p.amount) % 1;
      gl.useProgram(program);
      bindTexture(gl, 0, inputs.in, u.uIn);
      gl.uniform2f(u.uResolution, ctx.width, ctx.height);
      gl.uniform1f(u.uAmount, p.amount);
      gl.uniform1f(u.uLines, p.lines);
      gl.uniform1f(u.uScanlines, p.scanlines);
      gl.uniform1f(u.uSmear, p.smear);
      gl.uniform1f(u.uRing, p.ring);
      gl.uniform1f(u.uRingSpacing, p.ringSpacing);
      gl.uniform1f(u.uRingDecay, p.ringDecay);
      gl.uniform1f(u.uChromaShift, p.chromaShift);
      gl.uniform1f(u.uChromaBleed, p.chromaBleed);
      gl.uniform1f(u.uJitter, p.jitter);
      gl.uniform1f(u.uJitterSeed, Math.floor(clock * p.jitterSpeed) % 1000);
      gl.uniform1f(u.uFlag, p.flag);
      gl.uniform1f(u.uHShift, p.hShift);
      gl.uniform1f(u.uRollPos, roll);
      gl.uniform1f(u.uNoise, p.noise);
      gl.uniform1f(u.uNoiseSeed, Math.floor(clock * 60) % 1000);
      gl.uniform1f(u.uStreaks, p.streaks);
      drawFullscreen(gl);
    },
    addControls(folder, p) {
      folder.addBinding(p, 'amount', { min: 0, max: 3 });

      const lines = folder.addFolder({ title: 'Lines', expanded: false });
      addCurvedSlider(lines, p, 'lines', { curve: 'log', min: 60, max: 2160 });
      lines.addBinding(p, 'scanlines', { min: 0, max: 1 });

      const smear = folder.addFolder({ title: 'Smear & ringing', expanded: false });
      smear.addBinding(p, 'smear', { min: 0, max: 1 });
      smear.addBinding(p, 'ring', { min: 0, max: 4 });
      addCurvedSlider(smear, p, 'ringSpacing', { curve: 'log', min: 0.0005, max: 0.05, label: 'ring spacing' });
      smear.addBinding(p, 'ringDecay', { label: 'ring decay', min: 0, max: 0.98 });

      const colour = folder.addFolder({ title: 'Colour', expanded: false });
      colour.addBinding(p, 'chromaShift', { label: 'chroma shift', min: 0, max: 1 });
      colour.addBinding(p, 'chromaBleed', { label: 'chroma bleed', min: 0, max: 1 });

      const sync = folder.addFolder({ title: 'Jitter & sync', expanded: false });
      sync.addBinding(p, 'jitter', { min: 0, max: 1 });
      addCurvedSlider(sync, p, 'jitterSpeed', { curve: 'log', min: 0.1, max: 60, label: 'jitter speed' });
      sync.addBinding(p, 'flag', { min: -1, max: 1 });
      sync.addBinding(p, 'hShift', { label: 'h shift', min: -1, max: 1 });
      addCurvedSlider(sync, p, 'vRoll', { curve: 'signed', max: 10, label: 'v roll' });

      const noise = folder.addFolder({ title: 'Noise', expanded: false });
      noise.addBinding(p, 'noise', { min: 0, max: 1 });
      noise.addBinding(p, 'streaks', { min: 0, max: 1 });
    },
  };
}
