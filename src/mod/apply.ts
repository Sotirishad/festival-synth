// Applies the mod matrix every frame — non-destructively. Your slider values in `state` are never
// changed: the result is a copy of `state.modules` (only the touched modules are copied) that
// only the renderer sees.
//   value = your value + amount × (slider range) × shaped signal   (along the slider's own curve, clamped)

import type { AppState } from '../state/state';
import { getTarget } from './targets';
import type { ModRoute, ModSources } from './types';

type Modules = AppState['modules'];

/**
 * threshold → curve: the signal a route actually uses. 0–1 for sound; bipolar LFOs (−1…+1)
 * keep their sign (threshold and curve apply to the size of the swing).
 */
export function shapeSignal(v: number, r: Pick<ModRoute, 'threshold' | 'curve'>): number {
  const sign = v < 0 ? -1 : 1;
  const a = Math.min(1, Math.abs(v));
  const th = Math.min(0.999, Math.max(0, r.threshold));
  let x = a <= th ? 0 : (a - th) / (1 - th);
  if (r.curve === 'soft') x = Math.sqrt(x);
  else if (r.curve === 'hard') x = x * x;
  return sign * Math.min(1, Math.max(0, x));
}

export interface Modulator {
  /** Current modulated value of each route's target, by route id (for the panel's live readout). */
  readonly live: Map<string, number>;
  /**
   * Step 1: every route's offset per target path (slider-position units), plus `extra`
   * (trigger bursts). Includes non-module targets such as 'scenes.crossfade'.
   */
  computeOffsets(state: AppState, sig: ModSources, dt: number, extra?: Map<string, number>): Map<string, number>;
  /** Step 2: put the offsets on top of `base` (your settings, or the crossfader blend) → a copy. */
  applyOffsets(state: AppState, base: Modules, offsets: Map<string, number>): Modules;
  /** Both steps on your own settings. */
  apply(state: AppState, sig: ModSources, dt: number, extra?: Map<string, number>): Modules;
}

export function createModulator(): Modulator {
  const smoothed = new Map<string, number>();
  const live = new Map<string, number>();
  let activeRoutes: ModRoute[] = [];

  const m: Modulator = {
    live,
    computeOffsets(state, sig, dt, extra) {
      const { routes, master } = state.mod;
      activeRoutes = master === 0 ? [] : routes.filter((r) => r.enabled && r.amount !== 0 && getTarget(r.target));
      const offsets = new Map<string, number>(extra ?? []);
      for (const r of activeRoutes) {
        const raw = shapeSignal(sig[r.source], r);
        const prev = smoothed.get(r.id) ?? raw;
        const k = r.smoothing > 0 ? 1 - Math.exp(-dt / (r.smoothing / 1000)) : 1;
        const s = prev + (raw - prev) * k;
        smoothed.set(r.id, s);
        offsets.set(r.target, (offsets.get(r.target) ?? 0) + r.amount * master * s);
      }
      // Forget smoothing memory of routes that no longer exist.
      for (const id of smoothed.keys()) if (!activeRoutes.some((r) => r.id === id)) smoothed.delete(id);
      return offsets;
    },

    applyOffsets(state, baseModules, offsets) {
      live.clear();
      if (offsets.size === 0) return baseModules;
      const base = baseModules as unknown as Record<string, Record<string, unknown>>;
      const out: Record<string, Record<string, unknown>> = { ...base };
      const values = new Map<string, number>();
      for (const [path, off] of offsets) {
        const t = getTarget(path);
        const b = t ? base[t.moduleId]?.[t.key] : undefined;
        if (!t || typeof b !== 'number') {
          if (t && path === 'scenes.crossfade') values.set(path, Math.min(1, Math.max(0, state.scenes.crossfader.value + off)));
          continue;
        }
        const n = Math.min(1, Math.max(0, t.toNorm(Math.min(t.max, Math.max(t.min, b))) + off));
        const v = t.fromNorm(n);
        if (out[t.moduleId] === base[t.moduleId]) out[t.moduleId] = { ...base[t.moduleId] };
        out[t.moduleId][t.key] = v;
        values.set(path, v);
      }
      for (const r of activeRoutes) {
        const v = values.get(r.target);
        if (v !== undefined) live.set(r.id, v);
      }
      return out as unknown as Modules;
    },

    apply(state, sig, dt, extra) {
      return m.applyOffsets(state, state.modules, m.computeOffsets(state, sig, dt, extra));
    },
  };
  return m;
}
