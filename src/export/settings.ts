// Export settings (live in state.export, plain JSON).

export type ExportType = 'png' | 'jpeg' | 'pdf' | 'mp4' | 'gif';

export interface ExportSettings {
  type: ExportType;
  /** JPEG / PDF image quality, 0.5–1. */
  quality: number;
  /** MP4 / GIF length in seconds. */
  duration: number;
  mp4Fps: number;
  gifFps: number;
  /** Fraction of the Format size used for video (1, 0.5, 0.25). */
  mp4Scale: number;
  gifScale: number;
  /** GIF palette size, 2–256. */
  gifColours: number;
  /** MP4 / GIF: follow the audio file loaded in the Audio menu, frame by frame. */
  audioSync: boolean;
  /** Part of the track to render, in seconds (to = 0 → until the end). */
  syncFrom: number;
  syncTo: number;
  /** MP4: put that part of the track in the file as the soundtrack. */
  withSoundtrack: boolean;
}

export const exportDefaults = (): ExportSettings => ({
  type: 'png',
  quality: 0.95,
  duration: 5,
  mp4Fps: 30,
  gifFps: 15,
  mp4Scale: 1,
  gifScale: 0.5,
  gifColours: 256,
  audioSync: false,
  syncFrom: 0,
  syncTo: 0,
  withSoundtrack: true,
});

export const isVideo = (t: ExportType) => t === 'mp4' || t === 'gif';
