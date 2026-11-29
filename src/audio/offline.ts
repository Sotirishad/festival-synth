// Offline analysis of an audio file for synced video export.
// The file is played through the same kind of analyser as live mode, but inside an
// OfflineAudioContext (faster than real time). Rendering pauses 60× per second of music,
// and the same `createAnalysis().update` used live records the signals at that moment.

import { createAnalysis } from './analysis';
import type { AudioSettings } from './settings';
import type { AudioSignals } from './signals';

/** The signals at one moment of the track (everything except the spectrum). */
export type SignalSnapshot = Omit<AudioSignals, 'spectrum' | 'sampleRate'>;

export interface FileAnalysis {
  buffer: AudioBuffer;
  /** Seconds between snapshots (1/60). */
  step: number;
  /** Snapshot k describes the moment (k + 1) × step. */
  frames: SignalSnapshot[];
  /** Snapshot for a moment of the track (seconds). */
  at(t: number): SignalSnapshot;
}

export class AnalysisCancelled extends Error {}

const STEP = 1 / 60;

export async function analyseFile(
  file: File,
  settings: AudioSettings,
  onProgress: (fraction: number) => void,
  isCancelled: () => boolean,
): Promise<FileAnalysis> {
  const buffer = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await file.arrayBuffer());
  const off = new OfflineAudioContext(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
  const src = off.createBufferSource();
  src.buffer = buffer;
  const analyser = off.createAnalyser();
  analyser.fftSize = 4096; // same as live mode
  analyser.smoothingTimeConstant = 0.2;
  src.connect(analyser);
  analyser.connect(off.destination);

  const freq = new Float32Array(analyser.frequencyBinCount);
  const time = new Float32Array(analyser.fftSize);
  const sig: AudioSignals = {
    lows: 0, mids: 0, highs: 0, level: 0, pitch: 0, beat: 0,
    db: -Infinity, hz: 0, bpm: 0, beatCount: 0, spectrum: null, sampleRate: buffer.sampleRate,
  };
  const analysis = createAnalysis();
  const frames: SignalSnapshot[] = [];
  const n = Math.floor(buffer.duration / STEP) - 1;
  let cancelled = false;

  for (let k = 1; k <= n; k++) {
    void off.suspend(k * STEP).then(() => {
      if (!cancelled) {
        analyser.getFloatFrequencyData(freq);
        analyser.getFloatTimeDomainData(time);
        analysis.update(sig, freq, time, buffer.sampleRate, STEP, settings);
        const { spectrum: _s, sampleRate: _r, ...snap } = sig;
        frames.push({ ...snap });
        if (k % 30 === 0) onProgress(k / n);
        if (isCancelled()) cancelled = true;
      }
      void off.resume();
    });
  }
  src.start(0);
  await off.startRendering();
  if (cancelled) throw new AnalysisCancelled();
  onProgress(1);

  return {
    buffer,
    step: STEP,
    frames,
    at(t: number) {
      const i = Math.min(frames.length - 1, Math.max(0, Math.round(t / STEP) - 1));
      return frames[i];
    },
  };
}
