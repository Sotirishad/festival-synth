// Where every letter goes. Lines, tracking, leading and alignment are worked out in em (font-size units)
// from the browser's own measurements (kerning included); paths (wave / orbit) then move and turn each
// letter, and motion (scale, bounce, sway) moves the whole block. Pure maths — no drawing here.

import { fonts } from './fonts';
import type { TypographyParams } from './params';

export interface Glyph {
  ch: string;
  /** Centre of the letter, in em, relative to the block centre (y down). */
  x: number;
  y: number;
  /** Radians, clockwise. */
  angle: number;
}

export interface TextLayout {
  glyphs: Glyph[];
  /** Pixels per em (size × scale × frame height). */
  em: number;
  /** Block centre in canvas pixels (y down). */
  cx: number;
  cy: number;
  /** Block rotation, radians clockwise. */
  angle: number;
  /** Half the capital height, in em: letters are drawn on a baseline this far below their centre. */
  capHalf: number;
}

interface Measured {
  /** Per line: each letter's left edge and width (em, without tracking), and the line width. */
  lines: { chars: string[]; left: number[]; width: number[]; total: number }[];
  /** Capital height (of "H"), in em. */
  cap: number;
}

const REF = 100; // measure at 100 px, then scale
const measureCtx = new OffscreenCanvas(4, 4).getContext('2d')!;
let cacheKey = '';
let cache: Measured = { lines: [], cap: 0.7 };

function measure(p: TypographyParams): Measured {
  const key = `${p.font}|${p.bold}|${p.italic}|${fonts.version}|${p.text}`;
  if (key === cacheKey) return cache;
  measureCtx.font = fonts.css(p.font, p.bold, p.italic, REF);
  const lines = p.text.split('\n').map((line) => {
    const chars = Array.from(line); // whole characters (emoji, accents) — not UTF-16 halves
    const left: number[] = [];
    const width: number[] = [];
    let prefix = '';
    let prev = 0;
    for (const ch of chars) {
      prefix += ch;
      const w = measureCtx.measureText(prefix).width / REF; // prefix width keeps kerning
      left.push(prev);
      width.push(w - prev);
      prev = w;
    }
    return { chars, left, width, total: prev };
  });
  cacheKey = key;
  cache = { lines, cap: measureCtx.measureText('H').actualBoundingBoxAscent / REF || 0.7 };
  return cache;
}

export function layoutText(p: TypographyParams, W: number, H: number, phase: number): TextLayout {
  const m = measure(p);
  const em = Math.max(0, p.size * p.scale) * H;
  const n = m.lines.length;
  const track = p.tracking;
  const toEm = (frac: number) => (em > 0 ? (frac * H) / em : 0); // frame fraction → em

  const glyphs: Glyph[] = [];
  const lineWidth = (l: Measured['lines'][number]) => l.total + Math.max(0, l.chars.length - 1) * track;
  // left / right align against the widest line, so the lines' edges line up and the block stays centred
  const widest = Math.max(0, ...m.lines.map(lineWidth));
  m.lines.forEach((line, li) => {
    const lineW = lineWidth(line);
    const x0 = p.align === 'left' ? -widest / 2 : p.align === 'right' ? widest / 2 - lineW : -lineW / 2;
    const y = (li - (n - 1) / 2) * p.leading;
    line.chars.forEach((ch, i) => {
      if (ch.trim() === '') return;
      const x = x0 + line.left[i] + i * track + line.width[i] / 2;
      glyphs.push(placeOnPath(p, ch, x, y, phase, toEm));
    });
  });

  const deg = Math.PI / 180;
  return {
    glyphs,
    em,
    cx: W / 2 + p.x * W,
    cy: H / 2 - p.y * H - p.bounce * em,
    angle: (p.rotation + p.sway) * deg,
    capHalf: m.cap / 2,
  };
}

/** Move one letter (centre x, y in em) onto the path. */
function placeOnPath(p: TypographyParams, ch: string, x: number, y: number, phase: number, toEm: (f: number) => number): Glyph {
  if (p.path === 'wave') {
    const wl = Math.max(1e-3, toEm(p.pathSize));
    const amp = toEm(p.pathAmount);
    const a = 2 * Math.PI * (x / wl + phase);
    const slope = (-amp * 2 * Math.PI * Math.cos(a)) / wl;
    return { ch, x, y: y - amp * Math.sin(a), angle: p.pathTilt ? Math.atan(slope) : 0 };
  }
  if (p.path === 'orbit') {
    const r = Math.max(1e-3, toEm(p.pathSize) - y); // lines below sit on smaller circles
    const t = x / r + 2 * Math.PI * phase;
    return { ch, x: r * Math.sin(t), y: -r * Math.cos(t), angle: p.pathTilt ? t : 0 };
  }
  return { ch, x, y, angle: 0 }; // straight; follow is done in the shader (per column)
}
