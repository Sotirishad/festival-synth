// Sliders that move on a curve but store and show the REAL value.
// - 'log':    equal slider distance per ×10 (0.01 → 0.1 → 1 → 10 → 100 → 1000)
// - 'signed': fine control around 0, huge values at both ends (e.g. drift in either direction)
// The state keeps the plain number, so presets aren't affected.

import type { FolderApi } from 'tweakpane';
import { registerTarget } from '../mod/targets';

interface CurvedOptions {
  curve: 'log' | 'signed';
  /** log: smallest value (> 0). signed: ignored. */
  min?: number;
  max: number;
  label?: string;
  /** signed only: steepness (default 3). */
  power?: number;
}

function formatValue(v: number): string {
  const a = Math.abs(v);
  if (a >= 100) return v.toFixed(0);
  if (a >= 10) return v.toFixed(1);
  if (a >= 1) return v.toFixed(2);
  if (a === 0) return '0';
  return v.toPrecision(2);
}

export function addCurvedSlider<T extends object>(
  folder: FolderApi,
  obj: T,
  key: keyof T & string,
  o: CurvedOptions,
) {
  const target = obj as Record<string, number>;
  let toValue: (s: number) => number;
  let toSlider: (v: number) => number;

  if (o.curve === 'log') {
    const min = o.min ?? 0.01;
    const ratio = Math.log(o.max / min);
    toValue = (s) => min * Math.exp(s * ratio);
    toSlider = (v) => Math.log(Math.max(v, min) / min) / ratio;
  } else {
    const p = o.power ?? 3;
    toValue = (s) => Math.sign(s) * o.max * Math.abs(s) ** p;
    toSlider = (v) => Math.sign(v) * Math.min(1, Math.abs(v) / o.max) ** (1 / p);
  }

  const lo = o.curve === 'log' ? 0 : -1;

  // Also a modulation target: modulation moves along the slider's own curve.
  const min = o.curve === 'log' ? o.min ?? 0.01 : -o.max;
  registerTarget(obj, key, o.label ?? key, min, o.max, {
    toNorm: (v) => (toSlider(v) - lo) / (1 - lo),
    fromNorm: (n) => toValue(lo + n * (1 - lo)),
  }, folder.title);
  const proxy = {
    get v() {
      return toSlider(target[key]);
    },
    set v(s: number) {
      // Only write on a real change: a panel refresh writes the same position back, and the
      // round trip through the curve would otherwise add tiny rounding errors (10 → 10.000000000000007).
      if (Math.abs(toSlider(target[key]) - s) < 1e-9) return;
      target[key] = toValue(Math.min(1, Math.max(lo, s)));
    },
  };
  return folder.addBinding(proxy, 'v', {
    label: o.label ?? key,
    min: lo,
    max: 1,
    format: (s: number) => formatValue(toValue(s)),
  });
}
