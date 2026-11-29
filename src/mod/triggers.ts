// Triggers: events (beats, or a signal rising above a level) that make jumps happen —
// step a dropdown, flip a switch, or give a slider a short burst.
// Non-destructive: they change the picture's working copy only. If you change a control
// yourself, your value wins and the trigger carries on from it.

import type { AppState } from '../state/state';
import { getChoice, getSwitch, getTarget } from './targets';
import type { ModSource, ModSources } from './types';

export type TriggerWhen = 'beat' | 'rises';
export type TriggerAction = 'next' | 'previous' | 'random' | 'toggle' | 'burst';

export interface TriggerSettings {
  id: string;
  enabled: boolean;
  when: TriggerWhen;
  /** Beat mode: fire every N beats. */
  every: number;
  /** Rises mode: which signal and the level it has to cross upwards. */
  source: ModSource;
  level: number;
  /** 0–1: probability that an event really fires. */
  chance: number;
  action: TriggerAction;
  /** 'shapeA.shape' (dropdown), 'shapeB.enabled' (switch) or a slider path (burst). */
  target: string;
  /** Burst: jump size, −1…+1 of the slider's range. */
  amount: number;
  /** Burst: how long it takes to fall back, ms. */
  length: number;
}

export const makeTrigger = (over: Partial<TriggerSettings> = {}): TriggerSettings => ({
  id: `t${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`,
  enabled: true, when: 'beat', every: 1, source: 'highs', level: 0.6, chance: 1,
  action: 'next', target: 'shapeA.shape', amount: 0.5, length: 300,
  ...over,
});

type Modules = AppState['modules'];
type Bag = Record<string, Record<string, unknown>>;
interface Override { path: string; value: unknown; base: unknown }

/** Small repeatable random generator (same seed → same sequence of choices). */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createTriggerEngine() {
  const rng = mulberry32(20261129);
  const fired = new Map<string, number>();
  const beatIdx = new Map<string, number>();
  const armed = new Map<string, boolean>();
  const env = new Map<string, number>();
  const overrides = new Map<string, Override>(); // by trigger id
  let lastBeatCount = -1;

  const split = (path: string) => {
    const i = path.indexOf('.');
    return [path.slice(0, i), path.slice(i + 1)] as const;
  };
  const baseOf = (state: AppState, path: string) => {
    const [m, k] = split(path);
    return (state.modules as unknown as Bag)[m]?.[k];
  };

  function fire(state: AppState, t: TriggerSettings) {
    if (rng() >= t.chance) return;
    fired.set(t.id, (fired.get(t.id) ?? 0) + 1);
    if (t.action === 'burst') {
      env.set(t.id, 1);
      return;
    }
    const base = baseOf(state, t.target);
    const prev = overrides.get(t.id);
    const cur = prev && prev.path === t.target && prev.base === base ? prev.value : base;
    if (t.action === 'toggle') {
      if (!getSwitch(t.target)) return;
      overrides.set(t.id, { path: t.target, value: !cur, base });
      return;
    }
    const c = getChoice(t.target);
    if (!c || c.values.length === 0) return;
    const n = c.values.length;
    const i = Math.max(0, c.values.indexOf(cur));
    const next = t.action === 'next' ? (i + 1) % n : t.action === 'previous' ? (i - 1 + n) % n : Math.floor(rng() * n);
    overrides.set(t.id, { path: t.target, value: c.values[next], base });
  }

  return {
    /** Detect events and fire. `dt` in seconds (real time). */
    update(state: AppState, sources: ModSources, beatCount: number, dt: number) {
      const newBeats = lastBeatCount < 0 ? 0 : Math.max(0, beatCount - lastBeatCount);
      lastBeatCount = beatCount;
      const ids = new Set<string>();
      for (const t of state.triggers) {
        ids.add(t.id);
        if (!t.enabled) {
          overrides.delete(t.id);
          env.delete(t.id);
          continue;
        }
        if (t.when === 'beat') {
          for (let b = 0; b < newBeats; b++) {
            const idx = (beatIdx.get(t.id) ?? 0) + 1;
            beatIdx.set(t.id, idx);
            if (idx % Math.max(1, t.every) === 0) fire(state, t);
          }
        } else {
          const v = Math.abs(sources[t.source] ?? 0);
          const isArmed = armed.get(t.id) ?? true;
          if (isArmed && v > t.level) {
            armed.set(t.id, false);
            fire(state, t);
          } else if (!isArmed && v < t.level - 0.05) armed.set(t.id, true);
        }
        // Burst envelope falls back to ~5 % over `length`.
        const e = env.get(t.id);
        if (e !== undefined) env.set(t.id, e * Math.exp((-3 * dt) / Math.max(0.01, t.length / 1000)));
      }
      // Forget triggers that were removed.
      for (const map of [fired, beatIdx, armed, env, overrides]) for (const id of map.keys()) if (!ids.has(id)) map.delete(id);
    },

    /** Burst offsets per slider path (slider-position units), to add on top of the routes. */
    burstOffsets(state: AppState): Map<string, number> {
      const out = new Map<string, number>();
      for (const t of state.triggers) {
        const e = env.get(t.id);
        if (!t.enabled || t.action !== 'burst' || !e || !getTarget(t.target)) continue;
        out.set(t.target, (out.get(t.target) ?? 0) + t.amount * e);
      }
      return out;
    },

    /** Write the current step / toggle values onto the working copy. Your own changes win. */
    applyOverrides(state: AppState, modules: Modules): Modules {
      if (overrides.size === 0) return modules;
      const base = state.modules as unknown as Bag;
      let out = modules as unknown as Bag;
      for (const [id, o] of overrides) {
        const t = state.triggers.find((x) => x.id === id);
        if (!t || t.target !== o.path || baseOf(state, o.path) !== o.base) {
          overrides.delete(id); // removed / retargeted, or you changed the control yourself
          continue;
        }
        const [m, k] = split(o.path);
        if (out === (base as unknown)) out = { ...base };
        if (out[m] === base[m]) out[m] = { ...base[m] };
        out[m][k] = o.value;
      }
      return out as unknown as Modules;
    },

    /** For the panel: "fired 12× · now: star". */
    describe(state: AppState, t: TriggerSettings): string {
      const n = fired.get(t.id) ?? 0;
      let now = '';
      if (t.action === 'burst') now = `${Math.round((env.get(t.id) ?? 0) * 100)} %`;
      else {
        const o = overrides.get(t.id);
        const v = o ? o.value : baseOf(state, t.target);
        if (t.action === 'toggle') now = v ? 'on' : 'off';
        else {
          const c = getChoice(t.target);
          now = c ? c.names[c.values.indexOf(v)] ?? String(v) : String(v);
        }
      }
      return `fired ${n}× · now: ${now}`;
    },
  };
}

export type TriggerEngine = ReturnType<typeof createTriggerEngine>;
