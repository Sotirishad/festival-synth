// Live audio meters inside the Audio menu: mini spectrum (with crossover lines and pitch marker),
// bars for lows / mids / highs / level, and a beat light with the estimated BPM.

import type { AudioSettings } from './settings';
import type { AudioSignals } from './signals';

const W = 260;
const H = 132;
const COL = { lows: '#ff5a5a', mids: '#4ade80', highs: '#60a5fa', level: '#e5e5e5', beat: '#f5c518', grid: '#444' };
const FMIN = 20;
const FMAX = 20000;
const xOfHz = (hz: number) => (Math.log(hz / FMIN) / Math.log(FMAX / FMIN)) * W;

export function createMeters(host: HTMLElement, signals: AudioSignals, settings: () => AudioSettings) {
  const canvas = document.createElement('canvas');
  canvas.className = 'audio-meters';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  host.appendChild(canvas);
  const g = canvas.getContext('2d')!;
  g.scale(dpr, dpr);
  let raf = 0;

  function bar(y: number, label: string, v: number, colour: string, text: string) {
    g.fillStyle = '#222';
    g.fillRect(48, y, W - 100, 10);
    g.fillStyle = colour;
    g.fillRect(48, y, (W - 100) * Math.max(0, Math.min(1, v)), 10);
    g.fillStyle = '#bbb';
    g.fillText(label, 2, y + 9);
    g.fillText(text, W - 48, y + 9);
  }

  function draw() {
    const s = settings();
    g.clearRect(0, 0, W, H);
    g.font = '9px ui-monospace, Menlo, monospace';

    // Spectrum (top 52 px): dB −100 … −10 on a log frequency axis.
    const top = 52;
    g.fillStyle = '#18181c';
    g.fillRect(0, 0, W, top);
    const spec = signals.spectrum;
    if (spec) {
      const binHz = signals.sampleRate / (2 * spec.length);
      g.beginPath();
      let first = true;
      for (let x = 0; x < W; x++) {
        const hz = FMIN * Math.pow(FMAX / FMIN, x / W);
        const i = Math.min(spec.length - 1, Math.max(1, Math.round(hz / binHz)));
        const v = Math.max(0, Math.min(1, (spec[i] + 100) / 90));
        const y = top - v * (top - 2);
        if (first) g.moveTo(x, y);
        else g.lineTo(x, y);
        first = false;
      }
      g.strokeStyle = '#9aa';
      g.lineWidth = 1;
      g.stroke();
    }
    // Crossovers and pitch marker.
    g.fillStyle = COL.grid;
    for (const hz of [s.lowMid, s.midHigh]) g.fillRect(xOfHz(hz), 0, 1, top);
    if (signals.hz > 0) {
      g.fillStyle = COL.beat;
      g.fillRect(xOfHz(signals.hz) - 1, 0, 2, top);
    }

    // Bars.
    bar(top + 6, 'LOWS', signals.lows, COL.lows, `${Math.round(signals.lows * 100)}`);
    bar(top + 20, 'MIDS', signals.mids, COL.mids, `${Math.round(signals.mids * 100)}`);
    bar(top + 34, 'HIGHS', signals.highs, COL.highs, `${Math.round(signals.highs * 100)}`);
    bar(top + 48, 'LEVEL', signals.level, COL.level, Number.isFinite(signals.db) ? `${signals.db.toFixed(0)} dB` : '−∞ dB');

    // Pitch + beat light.
    const y = top + 72;
    g.fillStyle = '#bbb';
    g.fillText(`PITCH ${signals.hz > 0 ? `${Math.round(signals.hz)} Hz` : '–'}`, 2, y);
    g.fillText(`BEAT`, 140, y);
    g.beginPath();
    g.arc(172, y - 3, 5, 0, Math.PI * 2);
    g.fillStyle = signals.beat > 0.1 ? COL.beat : '#333';
    g.globalAlpha = 0.35 + 0.65 * signals.beat;
    g.fill();
    g.globalAlpha = 1;
    g.fillStyle = '#bbb';
    g.fillText(signals.bpm > 0 ? `${Math.round(signals.bpm)} BPM` : '– BPM', 184, y);

    raf = requestAnimationFrame(draw);
  }
  raf = requestAnimationFrame(draw);

  return {
    dispose() {
      cancelAnimationFrame(raf);
      canvas.remove();
    },
  };
}
