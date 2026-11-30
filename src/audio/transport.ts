// Audio file playback row: a time bar (click / drag to jump) with "where / how long", and a loop on/off
// button. Plain DOM placed inside the Tweakpane panel, styled in style.css (.audio-transport).

import type { AudioEngine } from './engine';
import type { AudioSettings } from './settings';

const fmt = (s: number) =>
  Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '–:––';

export interface Transport {
  readonly element: HTMLElement;
  hidden: boolean;
  dispose(): void;
}

export function createTransport(engine: AudioEngine, s: AudioSettings): Transport {
  const row = document.createElement('div');
  row.className = 'audio-transport';

  const now = document.createElement('span');
  now.className = 'audio-time';
  const bar = document.createElement('input');
  bar.type = 'range';
  bar.min = '0';
  bar.max = '1';
  bar.step = 'any';
  bar.value = '0';
  bar.title = 'click or drag to jump';
  const total = document.createElement('span');
  total.className = 'audio-time';
  const loopBtn = document.createElement('button');
  loopBtn.type = 'button';
  loopBtn.title = 'start again from the beginning when the song ends';
  row.append(now, bar, total, loopBtn);

  let dragging = false;
  const draw = () => {
    const d = engine.duration;
    const t = engine.position;
    const known = Number.isFinite(d) && d > 0;
    bar.disabled = !known;
    if (!dragging) bar.value = known ? String(t / d) : '0';
    now.textContent = fmt(dragging && known ? Number(bar.value) * d : known ? t : NaN);
    total.textContent = fmt(known ? d : NaN);
    bar.style.setProperty('--fill', `${Number(bar.value) * 100}%`);
    loopBtn.textContent = s.loop ? 'loop: on' : 'loop: off';
    loopBtn.classList.toggle('on', s.loop);
  };

  // Jump while dragging, so the sound (and everything it moves) follows the bar right away.
  bar.addEventListener('pointerdown', () => (dragging = true));
  const release = () => (dragging = false);
  bar.addEventListener('pointerup', release);
  bar.addEventListener('change', release);
  bar.addEventListener('input', () => {
    engine.seek(Number(bar.value) * engine.duration);
    draw();
  });
  loopBtn.addEventListener('click', () => {
    s.loop = !s.loop;
    engine.apply();
    draw();
  });

  draw();
  const timer = window.setInterval(draw, 100);
  return {
    element: row,
    get hidden() {
      return row.hidden === true;
    },
    set hidden(v: boolean) {
      row.hidden = v;
    },
    dispose: () => window.clearInterval(timer),
  };
}
