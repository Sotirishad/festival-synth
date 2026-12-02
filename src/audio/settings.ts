// Audio settings (state.audio). Plain JSON, kept flat so "back to default" works with the panel.
// The audio itself (mic stream, loaded file) is runtime only — never saved, never uploaded.

/** 'video' = the sound of the MP4 clip loaded in Media A. */
export type AudioSource = 'off' | 'mic' | 'file' | 'test' | 'video';

export interface AudioSettings {
  source: AudioSource;
  /** Boosts every band at once (×0.25 … ×4), on top of each band's own gain. */
  sensitivity: number;
  /** 0 = plain · 1 = only the strongest hits move things (quiet parts sink towards 0). */
  punch: number;
  /** On: each band learns the music's recent quiet point and peak and swings 0–1 between them. Off: fixed −60…0 dB. */
  autoRange: boolean;
  /** Auto-range: how many seconds it takes to adapt to louder / quieter music. */
  adaptTime: number;
  /** Where lows end / highs start, in Hz. */
  lowMid: number;
  midHigh: number;
  // Per band: gain (sensitivity), attack / release in milliseconds (how fast it rises / falls).
  lowsGain: number; lowsAttack: number; lowsRelease: number;
  midsGain: number; midsAttack: number; midsRelease: number;
  highsGain: number; highsAttack: number; highsRelease: number;
  levelGain: number; levelAttack: number; levelRelease: number;
  /** 0 = only very strong hits count as beats, 1 = small bumps count too. */
  beatSensitivity: number;
  /** Test signal tempo. */
  bpm: number;
  /** Monitor volume for files / test signal (the mic is never played back). */
  volume: number;
  /** Silence the speakers only — analysis and modulation keep working. */
  mute: boolean;
  loop: boolean;
}

export const audioDefaults = (): AudioSettings => ({
  source: 'off',
  sensitivity: 1,
  punch: 0.5,
  autoRange: true,
  adaptTime: 4,
  lowMid: 250,
  midHigh: 4000,
  lowsGain: 1, lowsAttack: 10, lowsRelease: 120,
  midsGain: 1, midsAttack: 20, midsRelease: 150,
  highsGain: 1, highsAttack: 5, highsRelease: 100,
  levelGain: 1, levelAttack: 20, levelRelease: 200,
  beatSensitivity: 0.5,
  bpm: 120,
  volume: 0.8,
  mute: false,
  loop: true,
});
