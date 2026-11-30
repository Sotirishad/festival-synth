// Audio engine: plays / listens to the chosen source and feeds an analyser.
// Browsers only allow sound after a click / key press on the page. If sound is started without one
// (e.g. a file dropped on a freshly opened page), the browser blocks it silently: the engine notices,
// says so in the status line, and starts the sound on your next click or key press.

import { createTestSignal, type TestSignal } from './testSignal';
import type { AudioSettings, AudioSource } from './settings';

export interface AudioEngine {
  /** Human-readable status for the panel. */
  readonly status: string;
  readonly playing: boolean;
  readonly sampleRate: number;
  /** Switch source ('off' stops everything). Call from a click / change handler. */
  setSource(source: AudioSource): Promise<void>;
  loadFile(file: File): void;
  togglePlay(): void;
  /** Apply volume / loop / bpm changes. */
  apply(): void;
  /** The file to follow in audio-synced video export (audio file, or Media A's clip for video sound), or null. */
  readonly file: File | null;
  /** Media A's clip changed (null = none). Its sound is used when the source is 'video'. */
  setVideo(el: HTMLVideoElement | null, file: File | null, hasAudio: boolean): void;
  /** Latest spectrum (dB per bin) and waveform, or null when nothing is running. */
  read(): { freq: Float32Array; time: Float32Array } | null;
}

export function createAudioEngine(settings: () => AudioSettings): AudioEngine {
  let ctx: AudioContext | null = null;
  let analyser: AnalyserNode;
  let monitor: GainNode; // → speakers (files + test signal only)
  let freq: Float32Array<ArrayBuffer>;
  let time: Float32Array<ArrayBuffer>;
  let current: AudioSource = 'off';
  let status = 'Off — choose a source';

  let mic: { stream: MediaStream; node: MediaStreamAudioSourceNode } | null = null;
  let test: TestSignal | null = null;
  const audioEl = new Audio();
  audioEl.crossOrigin = 'anonymous';
  let elNode: MediaElementAudioSourceNode | null = null;
  let fileName = '';
  let loadedFile: File | null = null;
  // Video sound: Media A's <video> element (one source node per element — Web Audio allows only one).
  let video: { el: HTMLVideoElement; file: File; hasAudio: boolean } | null = null;
  const videoNodes = new WeakMap<HTMLVideoElement, MediaElementAudioSourceNode>();
  let videoNode: MediaElementAudioSourceNode | null = null;
  let wantFilePlay = false; // the file should be playing, but the browser blocked play()

  const BLOCKED = 'Sound is blocked by the browser until you interact — click anywhere on the page to start it';
  /** The browser is holding the sound back (no click / key press on the page yet). */
  const blocked = () => (!!ctx && ctx.state === 'suspended') || wantFilePlay;

  /** Start the file; if the browser refuses (no click yet), remember it and retry on the next click. */
  function playFile() {
    audioEl.play().then(
      () => (wantFilePlay = false),
      (e: Error) => {
        if (e.name === 'NotAllowedError') wantFilePlay = true; // AbortError = paused again meanwhile: fine
      },
    );
  }

  // First click / key press anywhere: let the sound out (resume the AudioContext, retry a blocked file).
  const unlock = () => {
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    if (wantFilePlay && current === 'file') playFile();
  };
  for (const type of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(type, unlock, { capture: true });

  function disconnectVideo() {
    videoNode?.disconnect();
    videoNode = null;
    if (video) video.el.muted = true;
  }

  function connectVideo() {
    disconnectVideo();
    if (!video || !video.hasAudio || !ctx) return;
    let node = videoNodes.get(video.el);
    if (!node) videoNodes.set(video.el, (node = ctx.createMediaElementSource(video.el)));
    node.connect(analyser);
    node.connect(monitor);
    videoNode = node;
    video.el.muted = false;
  }

  function ensure(): AudioContext {
    if (!ctx) {
      ctx = new AudioContext();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0.2;
      freq = new Float32Array(analyser.frequencyBinCount);
      time = new Float32Array(analyser.fftSize);
      monitor = ctx.createGain();
      monitor.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {}); // stays suspended without a click: see unlock()
    return ctx;
  }

  function stopAll() {
    if (mic) {
      mic.stream.getTracks().forEach((t) => t.stop());
      mic.node.disconnect();
      mic = null;
    }
    if (test) {
      test.stop();
      test = null;
    }
    audioEl.pause();
    wantFilePlay = false;
    disconnectVideo();
  }

  const fmt = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '–:––');

  const engine: AudioEngine = {
    get status() {
      if (current !== 'off' && current !== 'mic' && blocked()) return BLOCKED;
      if (current === 'file' && fileName) {
        return `${fileName} · ${fmt(audioEl.currentTime)} / ${fmt(audioEl.duration)}${audioEl.paused ? ' (paused)' : ''}`;
      }
      if (current === 'video') {
        if (!video) return 'Video sound: Media A has no clip — load an MP4 in Media A';
        if (!video.hasAudio) return `Video sound: “${video.file.name}” has no sound`;
        const el = video.el;
        return `${video.file.name} (video sound) · ${fmt(el.currentTime)} / ${fmt(el.duration)}${el.paused ? ' (paused in Media A)' : ''}`;
      }
      if (current === 'test') return `Test signal · ${settings().bpm} BPM${test ? '' : ' (paused)'}`;
      return status;
    },
    get playing() {
      if (current === 'video') return !!video && !video.el.paused;
      return current === 'mic' ? !!mic : current === 'test' ? !!test : current === 'file' ? !audioEl.paused : false;
    },
    get file() {
      if (current === 'video') return video?.hasAudio ? video.file : null;
      return loadedFile;
    },

    setVideo(el, file, hasAudio) {
      disconnectVideo();
      video = el && file ? { el, file, hasAudio } : null;
      if (current === 'video') connectVideo();
    },
    get sampleRate() {
      return ctx?.sampleRate ?? 48000;
    },

    async setSource(source) {
      stopAll();
      current = source;
      if (source === 'off') {
        status = 'Off — choose a source';
        return;
      }
      const c = ensure();
      if (source === 'test') {
        test = createTestSignal(c, settings().bpm);
        test.output.connect(analyser);
        test.output.connect(monitor);
      } else if (source === 'mic') {
        status = 'Asking for microphone permission…';
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
          });
          if (current !== 'mic') return stream.getTracks().forEach((t) => t.stop());
          const node = c.createMediaStreamSource(stream);
          node.connect(analyser); // analysed only — never sent to the speakers (no feedback)
          mic = { stream, node };
          status = 'Microphone · listening';
        } catch (e) {
          status = `Microphone not available: ${(e as Error).name === 'NotAllowedError' ? 'permission was refused (allow it in the browser’s site settings)' : (e as Error).message}`;
        }
      } else if (source === 'file') {
        if (!elNode) {
          elNode = c.createMediaElementSource(audioEl);
          elNode.connect(analyser);
          elNode.connect(monitor);
        }
        status = 'No file loaded — click “load audio file…” or drop a file on the window';
        if (fileName) playFile();
      } else if (source === 'video') {
        connectVideo(); // play / pause / speed are Media A's controls
      }
      engine.apply();
    },

    loadFile(file) {
      if (audioEl.src) URL.revokeObjectURL(audioEl.src);
      audioEl.src = URL.createObjectURL(file); // stays on this computer
      fileName = file.name;
      loadedFile = file;
    },

    togglePlay() {
      if (current === 'file' && fileName) {
        if (audioEl.paused) playFile();
        else {
          audioEl.pause();
          wantFilePlay = false;
        }
      } else if (current === 'test') {
        if (test) {
          test.stop();
          test = null;
        } else void engine.setSource('test');
      }
    },

    apply() {
      const s = settings();
      if (monitor) monitor.gain.value = s.volume;
      audioEl.loop = s.loop;
      test?.setBpm(s.bpm);
    },

    read() {
      if (!ctx || current === 'off') return null;
      analyser.getFloatFrequencyData(freq);
      analyser.getFloatTimeDomainData(time);
      return { freq, time };
    },
  };
  return engine;
}
