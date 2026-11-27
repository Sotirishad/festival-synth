// The one central state object. Plain JSON only (numbers, strings, booleans,
// nested objects) so it can later be saved as a preset, shared as a link and undone.

export interface AppState {
  output: {
    /** Multiplier on screen resolution for the live preview (0.25–2). */
    renderScale: number;
    paused: boolean;
    showFps: boolean;
  };
  /** Temporary test pattern so we can see the GPU working. Replaced by real modules in Phase 1. */
  testPattern: {
    speed: number;
    scale: number;
    hue: number;
  };
}

export const defaultState = (): AppState => ({
  output: { renderScale: 1, paused: false, showFps: true },
  testPattern: { speed: 0.5, scale: 4, hue: 0.6 },
});

export const state: AppState = defaultState();
