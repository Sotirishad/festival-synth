// MP4 (H.264) and GIF, rendered frame by frame: every frame is exactly 1/fps apart,
// so the motion is perfectly smooth no matter how fast the computer is.

import {
  AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_HIGH, canEncodeAudio, canEncodeVideo,
  type Quality,
} from 'mediabunny';
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import type { FrameRenderer } from './renderFrame';

export interface VideoJob {
  renderer: FrameRenderer;
  width: number;
  height: number;
  fps: number;
  duration: number;
  /** Clock value to start from (continues from the live preview). */
  startTime: number;
  onProgress(done: number, total: number): void;
  isCancelled(): boolean;
  /** Called before frame i is drawn; t = seconds since the start of the video. */
  onFrame?(i: number, t: number): void;
  /** After modulation is stepped, before drawing: async work for this frame (e.g. decode a video clip frame). */
  beforeDraw?(dt: number): Promise<void>;
  /** MP4 only: how hard H.264 may compress (default: the library's "high" preset). */
  quality?: Quality;
  /** MP4 only: audio to put in the file, starting with frame 1. */
  soundtrack?: AudioBuffer;
}

export class ExportCancelled extends Error {}

const nextTick = () => new Promise((r) => setTimeout(r, 0));

async function* frames(job: VideoJob) {
  const total = Math.max(1, Math.round(job.duration * job.fps));
  const dt = 1 / job.fps;
  for (let i = 0; i < total; i++) {
    if (job.isCancelled()) throw new ExportCancelled();
    job.onFrame?.(i, i * dt);
    const ctx = { time: job.startTime + (i + 1) * dt, dt, width: job.width, height: job.height };
    job.renderer.prepare(ctx);
    await job.beforeDraw?.(dt);
    yield { i, total, pixels: job.renderer.draw(ctx) };
  }
}

export async function encodeMp4(job: VideoJob): Promise<Uint8Array> {
  // H.264 needs even dimensions.
  job.width -= job.width % 2;
  job.height -= job.height % 2;
  const quality = job.quality ?? QUALITY_HIGH;
  const ok = await canEncodeVideo('avc', { width: job.width, height: job.height, quality });
  if (!ok) {
    throw new Error(`This browser can't encode H.264 at ${job.width} × ${job.height}. Try video size 50 %.`);
  }

  const canvas = new OffscreenCanvas(job.width, job.height);
  const c2d = canvas.getContext('2d')!;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: 'avc', quality });
  output.addVideoTrack(source, { frameRate: job.fps });

  // Soundtrack (AAC), lined up with frame 1.
  let audio: AudioBufferSource | null = null;
  if (job.soundtrack) {
    const sb = job.soundtrack;
    const ok = await canEncodeAudio('aac', { numberOfChannels: sb.numberOfChannels, sampleRate: sb.sampleRate, quality: QUALITY_HIGH });
    if (!ok) throw new Error('This browser can’t encode AAC audio. Untick “include soundtrack” to export the video only.');
    audio = new AudioBufferSource({ codec: 'aac', quality: QUALITY_HIGH });
    output.addAudioTrack(audio);
  }
  await output.start();
  if (audio && job.soundtrack) {
    await audio.add(job.soundtrack);
    audio.close();
  }

  try {
    for await (const f of frames(job)) {
      c2d.putImageData(new ImageData(f.pixels, job.width, job.height), 0, 0);
      await source.add(f.i / job.fps, 1 / job.fps);
      job.onProgress(f.i + 1, f.total);
    }
  } catch (e) {
    await output.cancel();
    throw e;
  }
  await output.finalize();
  return new Uint8Array(output.target.buffer!);
}

export async function encodeGif(job: VideoJob, colours: number): Promise<Uint8Array> {
  const gif = GIFEncoder();
  const delay = Math.round(1000 / job.fps);
  for await (const f of frames(job)) {
    const palette = quantize(f.pixels, colours);
    gif.writeFrame(applyPalette(f.pixels, palette), job.width, job.height, { palette, delay, repeat: 0 });
    job.onProgress(f.i + 1, f.total);
    await nextTick(); // let the panel update
  }
  gif.finish();
  return gif.bytes();
}
