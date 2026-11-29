// Morphing between looks. Numbers glide along each slider's own curve, #hex colours blend,
// everything else (dropdowns, switches) switches halfway.

import { getTarget } from '../mod/targets';
import { DEFAULT_ORDER, type AppState } from '../state/state';

type Bag = Record<string, Record<string, unknown>>;
export type Modules = AppState['modules'];

export const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const HEX = /^#([0-9a-f]{6})$/i;
function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

function mixValue(path: string, a: unknown, b: unknown, t: number): unknown {
  if (typeof a === 'number' && typeof b === 'number') {
    const tg = getTarget(path);
    if (!tg) return a + (b - a) * t;
    const clamp = (v: number) => Math.min(tg.max, Math.max(tg.min, v));
    const n = tg.toNorm(clamp(a)) * (1 - t) + tg.toNorm(clamp(b)) * t;
    return tg.fromNorm(n);
  }
  if (typeof a === 'string' && typeof b === 'string' && HEX.test(a) && HEX.test(b)) return mixHex(a, b, t);
  return t < 0.5 ? a : b;
}

/**
 * Blend two sets of module settings. t = 0 → a, t = 1 → b (exact copies at both ends).
 * Modules missing from a scene (e.g. added in a later version) fall back to `fallback`.
 */
export function morphModules(a: Modules, b: Modules, t: number, fallback: Modules): Modules {
  if (t <= 0) return clone(a);
  if (t >= 1) return clone(b);
  const A = a as unknown as Bag, B = b as unknown as Bag, F = fallback as unknown as Bag;
  const out: Bag = {};
  for (const id of Object.keys(F)) {
    const ma = A[id] ?? F[id], mb = B[id] ?? F[id];
    const o: Record<string, unknown> = {};
    for (const key of new Set([...Object.keys(ma), ...Object.keys(mb)])) {
      o[key] = mixValue(`${id}.${key}`, ma[key] ?? mb[key], mb[key] ?? ma[key], t);
    }
    out[id] = o;
  }
  return out as unknown as Modules;
}

/** Write values into the existing setting objects (so every panel control stays connected). */
export function applyInPlace(target: Modules, values: Modules): void {
  const T = target as unknown as Bag, V = values as unknown as Bag;
  for (const id of Object.keys(V)) if (T[id]) Object.assign(T[id], V[id]);
}

/** Copy a patch (order + inputs) into the existing patch object. Returns true if the order changed. */
export function applyPatchInPlace(target: AppState['patch'], patch: AppState['patch']): boolean {
  // A scene saved before a module existed keeps that module in the rack (at its default spot).
  const order = [...patch.order];
  for (const id of DEFAULT_ORDER) if (!order.includes(id)) order.splice(DEFAULT_ORDER.indexOf(id), 0, id);
  const changed = target.order.join() !== order.join();
  if (changed) target.order.splice(0, target.order.length, ...order);
  for (const k of Object.keys(target.inputs)) delete (target.inputs as Record<string, unknown>)[k];
  Object.assign(target.inputs, clone(patch.inputs));
  return changed;
}
