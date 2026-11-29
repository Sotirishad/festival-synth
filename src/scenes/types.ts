// Scenes: saved looks (every module's settings + the patch) and how to move between them.
// Not part of a scene: format, export, audio settings, routes, LFOs, triggers (your performance setup).

import type { AppState } from '../state/state';

export interface Scene {
  id: string;
  name: string;
  modules: AppState['modules'];
  patch: AppState['patch'];
}

export interface SceneSettings {
  list: Scene[];
  transition: {
    /** 0 = instant cut. */
    length: number;
    unit: 'beats' | 'seconds';
    curve: 'linear' | 'smooth';
    /** Start straight away, or on the next detected beat. */
    start: 'now' | 'beat';
  };
  autoplay: {
    enabled: boolean;
    /** Change scene every N bars (1 bar = 4 beats). */
    everyBars: number;
    order: 'next' | 'random';
  };
  crossfader: {
    enabled: boolean;
    /** Scene ids. */
    a: string;
    b: string;
    /** 0 = scene A … 1 = scene B. */
    value: number;
  };
}

export const MAX_SCENES = 8;

export const scenesDefaults = (): SceneSettings => ({
  list: [],
  transition: { length: 4, unit: 'beats', curve: 'smooth', start: 'now' },
  autoplay: { enabled: false, everyBars: 4, order: 'next' },
  crossfader: { enabled: false, a: '', b: '', value: 0 },
});

export const newSceneId = () => `s${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
