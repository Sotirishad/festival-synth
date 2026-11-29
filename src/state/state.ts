// The one central state object. Plain JSON only (numbers, strings, booleans,
// nested objects) so it can later be saved as a preset, shared as a link and undone.

import { exportDefaults, type ExportSettings } from '../export/settings';
import { formatDefaults, type FormatSettings } from '../format/format';
import { invertDefaults, type InvertParams } from '../modules/invert/params';
import { glitchDefaults, type GlitchParams } from '../modules/glitch/params';
import { shapeDefaults, type ShapeParams } from '../modules/shape/params';
import { stairsDefaults, type StairsParams } from '../modules/stairs/params';
import { realModeDefaults, type RealModeParams } from '../modules/realMode/params';
import { oscillatorDefaults, type OscillatorParams } from '../modules/oscillator/params';

export interface AppState {
  /** Artwork size: preset, orientation, DPI/PPI, bleed. */
  format: FormatSettings;
  /** File type and video settings for Export. */
  export: ExportSettings;
  output: {
    /** Multiplier on screen resolution for the live preview (0.25–2). */
    renderScale: number;
    paused: boolean;
    showFps: boolean;
  };
  /** How modules are wired. For now a simple line: each feeds the next. */
  patch: {
    order: string[];
  };
  /** Each module's parameters, keyed by module id. */
  modules: {
    oscA: OscillatorParams;
    oscB: OscillatorParams;
    shapeA: ShapeParams;
    shapeB: ShapeParams;
    stairs: StairsParams;
    invert: InvertParams;
    /** Fixed final stage: block bands jumping sideways. */
    glitch: GlitchParams;
    /** Fixed final stage: analog artefacts. */
    realMode: RealModeParams;
  };
}

export const defaultState = (): AppState => ({
  format: formatDefaults(),
  export: exportDefaults(),
  output: { renderScale: 1, paused: false, showFps: true },
  patch: { order: ['oscA', 'oscB', 'shapeA', 'shapeB', 'stairs', 'invert'] },
  modules: {
    oscA: oscillatorDefaults(),
    oscB: oscillatorDefaults({
      enabled: false,
      direction: 'horizontal',
      freq: 3,
      rate: 0.1,
      mixMode: 'difference',
    }),
    shapeA: shapeDefaults(),
    shapeB: shapeDefaults({ shape: 'circle', width: 0.5, height: 0.5, mixMode: 'difference' }),
    stairs: stairsDefaults(),
    invert: invertDefaults(),
    glitch: glitchDefaults(),
    realMode: realModeDefaults(),
  },
});

export const state: AppState = defaultState();
