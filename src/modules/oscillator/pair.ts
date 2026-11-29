// The Dual Osc: Oscillator A and B, linked so each can read the other's settings and drift.
// Drift for both advances once per frame, even when one of them is switched off
// (a hidden oscillator can still bend or sync the visible one, or drive a Shape).

import type { FrameContext, VideoModule } from '../../engine/types';
import { createOscillator, type OscLink } from './module';
import type { OscillatorParams } from './params';

type OscState = { oscA: OscillatorParams; oscB: OscillatorParams };
export type OscId = keyof OscState;

/** What other modules (Shapes) can read from the pair. */
export interface OscReader {
  /** Advance both drifts once per frame. Safe to call from several modules. */
  tick(ctx: FrameContext): void;
  get(id: OscId): { params: OscillatorParams; drift: number };
}

export interface OscillatorPair extends OscReader {
  modules: VideoModule<OscillatorParams>[];
  /** Dev/testing: set both drifts back to 0. */
  reset(): void;
}

export function createOscillatorPair(gl: WebGL2RenderingContext, getParams: () => OscState): OscillatorPair {
  const drift = { oscA: 0, oscB: 0 };
  let lastTime = -1;

  function tick(ctx: FrameContext) {
    if (ctx.time === lastTime) return; // already advanced this frame (or paused)
    lastTime = ctx.time;
    const s = getParams();
    drift.oscA = (drift.oscA + ctx.dt * s.oscA.rate) % 1;
    drift.oscB = (drift.oscB + ctx.dt * s.oscB.rate) % 1;
  }

  const get = (id: OscId) => ({ params: getParams()[id], drift: drift[id] });
  const link = (self: OscId, other: OscId): OscLink => ({
    tick,
    drift: () => drift[self],
    partner: () => get(other),
  });

  return {
    tick,
    get,
    reset() {
      drift.oscA = drift.oscB = 0;
    },
    modules: [
      createOscillator(gl, 'oscA', 'Oscillator A', link('oscA', 'oscB')),
      createOscillator(gl, 'oscB', 'Oscillator B', link('oscB', 'oscA')),
    ],
  };
}
