// Uniforms for one `Osc` struct in the shader. Used for both the oscillator itself (uSelf)
// and its partner (uPartner), so the two are set the same way.

import { DIRECTION_INDEX, WAVEFORM_INDEX, type OscillatorParams } from './params';

const FIELDS = ['waveform', 'direction', 'freq', 'phase', 'angle', 'pulseWidth', 'level', 'offset'] as const;
export type OscLocations = Record<(typeof FIELDS)[number], WebGLUniformLocation | null>;

export function oscLocations(gl: WebGL2RenderingContext, program: WebGLProgram, name: string): OscLocations {
  return Object.fromEntries(FIELDS.map((f) => [f, gl.getUniformLocation(program, `${name}.${f}`)])) as OscLocations;
}

/** Effective frequency: freq with fine detune (±10 %). */
export const effectiveFreq = (p: OscillatorParams) => Math.max(0, p.freq * (1 + 0.1 * p.fine));

export function setOsc(gl: WebGL2RenderingContext, l: OscLocations, p: OscillatorParams, drift: number): void {
  gl.uniform1i(l.waveform, WAVEFORM_INDEX[p.waveform]);
  gl.uniform1i(l.direction, DIRECTION_INDEX[p.direction]);
  gl.uniform1f(l.freq, effectiveFreq(p));
  gl.uniform1f(l.phase, p.phase - drift);
  gl.uniform1f(l.angle, (p.angle * Math.PI) / 180);
  gl.uniform1f(l.pulseWidth, p.pulseWidth);
  gl.uniform1f(l.level, p.level);
  gl.uniform1f(l.offset, p.offset);
}
