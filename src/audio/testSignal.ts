// Built-in test signal: kick on every beat, hi-hats on the off-beats, and a slowly sweeping tone.
// Lets you design audio reactivity without a mic or a music file.

export interface TestSignal {
  output: AudioNode;
  setBpm(bpm: number): void;
  stop(): void;
}

export function createTestSignal(ctx: AudioContext, bpm: number): TestSignal {
  const out = ctx.createGain();
  out.gain.value = 0.9;

  // Noise buffer for the hats.
  const noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  // Sweeping tone: 220 Hz → 1760 Hz → 220 Hz every 8 seconds.
  const tone = ctx.createOscillator();
  tone.type = 'triangle';
  const toneGain = ctx.createGain();
  toneGain.gain.value = 0.12;
  tone.connect(toneGain).connect(out);
  tone.frequency.setValueAtTime(220, ctx.currentTime);
  let sweepUntil = ctx.currentTime;
  let sweepUp = true;
  tone.start();

  let beatLen = 60 / bpm;
  let nextStep = ctx.currentTime + 0.05; // 8th-note steps
  let step = 0;

  function kick(t: number) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.15);
    g.gain.setValueAtTime(1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.32);
  }

  function hat(t: number, level: number) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    src.connect(hp).connect(g).connect(out);
    src.start(t);
    src.stop(t + 0.08);
  }

  // Look-ahead scheduler: plan notes slightly ahead so timing stays tight.
  const timer = setInterval(() => {
    const ahead = ctx.currentTime + 0.12;
    while (nextStep < ahead) {
      if (step % 2 === 0) kick(nextStep);
      hat(nextStep, step % 2 === 1 ? 0.35 : 0.15);
      nextStep += beatLen / 2;
      step++;
    }
    if (ctx.currentTime >= sweepUntil - 0.05) {
      const end = sweepUntil + 4;
      tone.frequency.setValueAtTime(sweepUp ? 220 : 1760, sweepUntil);
      tone.frequency.exponentialRampToValueAtTime(sweepUp ? 1760 : 220, end);
      sweepUntil = end;
      sweepUp = !sweepUp;
    }
  }, 25);

  return {
    output: out,
    setBpm(b) {
      beatLen = 60 / Math.max(20, Math.min(300, b));
    },
    stop() {
      clearInterval(timer);
      tone.stop();
      out.disconnect();
    },
  };
}
