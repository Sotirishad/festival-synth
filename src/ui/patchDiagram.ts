// Live patch diagram: one box per module in chain order, the main signal line between them,
// and curved "cables" for every tap (module inputs, Keyer layers, Encoder R/G/B).

import { POST_CHAIN } from '../engine/chain';
import type { ModuleParams } from '../engine/types';
import { TAP_SOURCES, isTap } from '../modules/common/taps';
import type { AppState } from '../state/state';

const ROW = 22;
const BOX_W = 112;
const BOX_H = 17;
const BOX_X = 4;
const NS = 'http://www.w3.org/2000/svg';

const POST_LABELS: Record<string, string> = { encoder: 'Encoder', break: 'Break', glitch: 'Glitch', realMode: 'Real mode' };

interface Cable {
  from: string;
  to: string;
  colour: string;
  label: string;
}

function cablesOf(state: AppState): Cable[] {
  const m = state.modules;
  const cables: Cable[] = [];
  for (const [to, sel] of Object.entries(state.patch.inputs)) {
    if (sel && isTap(sel)) cables.push({ from: sel, to, colour: '#f5c518', label: 'in' });
  }
  if (isTap(m.keyer.background)) cables.push({ from: m.keyer.background, to: 'keyer', colour: '#ff9f1c', label: 'bg' });
  if (isTap(m.keyer.keySource)) cables.push({ from: m.keyer.keySource, to: 'keyer', colour: '#c084fc', label: 'key' });
  const ch: [keyof typeof m.encoder, string, string][] = [
    ['rSource', '#ff5a5a', 'R'],
    ['gSource', '#4ade80', 'G'],
    ['bSource', '#60a5fa', 'B'],
  ];
  for (const [k, colour, label] of ch) {
    const src = m.encoder[k];
    if (typeof src === 'string' && isTap(src)) cables.push({ from: src, to: 'encoder', colour, label });
  }
  return cables;
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

export function createPatchDiagram(host: HTMLElement, state: AppState) {
  const wrap = document.createElement('div');
  wrap.className = 'patch-diagram';
  host.appendChild(wrap);
  let lastKey = '';

  function draw() {
    const rows = [...state.patch.order, ...POST_CHAIN];
    const enabled = (id: string) => !!(state.modules as unknown as Record<string, ModuleParams>)[id]?.enabled;
    const cables = cablesOf(state);
    // Modules moved by an active route: ♪ = by sound, ∿ = by an LFO.
    const active = state.mod.routes.filter((r) => r.enabled && r.amount !== 0);
    const bySound = new Set(active.filter((r) => !r.source.startsWith('lfo')).map((r) => r.target.split('.')[0]));
    const byLfo = new Set(active.filter((r) => r.source.startsWith('lfo')).map((r) => r.target.split('.')[0]));
    // ⚡ = touched by a trigger.
    const byTrigger = new Set(state.triggers.filter((t) => t.enabled).map((t) => t.target.split('.')[0]));
    const key = JSON.stringify([rows, rows.map(enabled), state.patch.inputs, cables, [...bySound], [...byLfo], [...byTrigger]]);
    if (key === lastKey) return;
    lastKey = key;

    const gap = 12; // extra space between the patch and the fixed output stage
    const yOf = (id: string) => {
      const i = rows.indexOf(id);
      return 8 + i * ROW + (i >= state.patch.order.length ? gap : 0);
    };
    const height = yOf(rows[rows.length - 1]) + ROW;
    const svg = el('svg', { width: '100%', viewBox: `0 0 214 ${height}`, role: 'img' });
    svg.appendChild(el('title', {})).textContent = 'Patch diagram';

    // Main signal line (dashed where a module ignores the chain and takes another input).
    for (let i = 1; i < rows.length; i++) {
      const to = rows[i];
      const sel = (state.patch.inputs as Record<string, string | undefined>)[to] ?? 'chain';
      const x = BOX_X + BOX_W / 2;
      svg.appendChild(el('line', {
        x1: x, y1: yOf(rows[i - 1]) + BOX_H, x2: x, y2: yOf(to),
        stroke: '#888', 'stroke-width': 1.5, 'stroke-dasharray': sel === 'chain' ? '' : '2 3',
      }));
    }

    // Module boxes.
    for (const id of rows) {
      const on = enabled(id);
      const g = el('g', { opacity: on ? 1 : 0.35 });
      g.appendChild(el('rect', {
        x: BOX_X, y: yOf(id), width: BOX_W, height: BOX_H, rx: 3,
        fill: POST_CHAIN.includes(id) ? '#2a2a33' : '#33333d', stroke: on ? '#ddd' : '#666', 'stroke-width': 1,
      }));
      const t = el('text', { x: BOX_X + 6, y: yOf(id) + 12.5, fill: '#eee', 'font-size': 10, 'font-family': 'ui-monospace, Menlo, monospace' });
      const sel = (state.patch.inputs as Record<string, string | undefined>)[id];
      t.textContent = `${(TAP_SOURCES as Record<string, string>)[id] ?? POST_LABELS[id]}${bySound.has(id) ? ' ♪' : ''}${byLfo.has(id) ? ' ∿' : ''}${byTrigger.has(id) ? ' ⚡' : ''}${on ? '' : ' (off)'}${sel === 'black' ? ' ← black' : ''}`;
      g.appendChild(t);
      svg.appendChild(g);
    }

    // Tap cables on the right, each one bulging a bit further out so they don't overlap.
    cables.forEach((c, k) => {
      const valid = rows.indexOf(c.from) < rows.indexOf(c.to) && enabled(c.from);
      const colour = valid ? c.colour : '#ff3b3b';
      const x0 = BOX_X + BOX_W;
      const y1 = yOf(c.from) + BOX_H / 2;
      const y2 = yOf(c.to) + BOX_H / 2 + (k % 3) * 2 - 2;
      const bulge = x0 + 14 + (k % 5) * 11;
      svg.appendChild(el('path', {
        d: `M ${x0} ${y1} C ${bulge} ${y1}, ${bulge} ${y2}, ${x0} ${y2}`,
        fill: 'none', stroke: colour, 'stroke-width': 2, 'stroke-linecap': 'round',
        'stroke-dasharray': valid ? '' : '3 3',
      }));
      const label = el('text', { x: bulge + 3, y: (y1 + y2) / 2 + 3, fill: colour, 'font-size': 9, 'font-family': 'ui-monospace, Menlo, monospace' });
      label.textContent = valid ? c.label : `${c.label}: ${enabled(c.from) ? 'later' : 'off'}`;
      svg.appendChild(label);
    });

    wrap.replaceChildren(svg);
  }

  draw();
  const timer = setInterval(draw, 300); // also picks up changes made outside the panel
  return {
    draw,
    dispose() {
      clearInterval(timer);
      wrap.remove();
    },
  };
}
