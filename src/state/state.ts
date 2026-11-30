// The one central state object. Plain JSON only (numbers, strings, booleans,
// nested objects) so it can later be saved as a preset, shared as a link and undone.

import { audioDefaults, type AudioSettings } from '../audio/settings';
import { modDefaults, type ModSettings } from '../mod/types';
import { lfoDefaults, type LfoSettings } from '../mod/lfo';
import type { TriggerSettings } from '../mod/triggers';
import { scenesDefaults, type SceneSettings } from '../scenes/types';
import { breakDefaults, type BreakParams } from '../modules/break/params';
import { exportDefaults, type ExportSettings } from '../export/settings';
import { formatDefaults, type FormatSettings } from '../format/format';
import { glitchDefaults, type GlitchParams } from '../modules/glitch/params';
import { shapeDefaults, type ShapeParams } from '../modules/shape/params';
import { stairsDefaults, type StairsParams } from '../modules/stairs/params';
import { ribbonsDefaults, type RibbonsParams } from '../modules/ribbons/params';
import { colorMixDefaults, type ColorMixParams } from '../modules/colorMix/params';
import { keyerDefaults, type KeyerParams } from '../modules/keyer/params';
import { encoderDefaults, type EncoderParams } from '../modules/encoder/params';
import { realModeDefaults, type RealModeParams } from '../modules/realMode/params';
import { oscillatorDefaults, type OscillatorParams } from '../modules/oscillator/params';
import { mediaDefaults, type MediaParams } from '../modules/media/params';
import { typographyDefaults, type TypographyParams } from '../modules/typography/params';
import { solarizeDefaults, type SolarizeParams } from '../modules/solarize/params';
import type { TapId } from '../modules/common/taps';

/** What plugs into a module's input jack: the previous module, nothing, or an earlier module (tap). */
export type PatchInput = 'chain' | 'black' | TapId;

/** Default chain order (the patchable modules; Encoder, Break, Glitch, Real mode always follow). Media A and B first, so every module can use the pictures.. */
export const DEFAULT_ORDER: TapId[] = ['mediaA', 'mediaB', 'oscA', 'oscB', 'shapeA', 'shapeB', 'stairs', 'ribbons', 'colorMix', 'typography', 'keyer', 'solarize'];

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
  /** How modules are wired: their order, and what plugs into each module's input. */
  patch: {
    order: TapId[];
    /** Missing entries mean 'chain' (the previous module). */
    inputs: Partial<Record<TapId, PatchInput>>;
  };
  /** Audio input + analysis settings (the audio itself is never stored). */
  audio: AudioSettings;
  /** Mod matrix: routes from audio signals / LFOs to sliders (applied on top, never changes your values). */
  mod: ModSettings;
  /** The 4 LFOs (movement sources for the mod matrix). */
  lfos: LfoSettings[];
  /** Triggers: beats / peaks → jumps (step a dropdown, flip a switch, burst a slider). */
  triggers: TriggerSettings[];
  /** Saved looks + transitions, auto-play and the A/B crossfader. */
  scenes: SceneSettings;
  /** Each module's parameters, keyed by module id. */
  modules: {
    /** Your own picture (JPEG / PNG / SVG); the file itself is never stored. */
    mediaA: MediaParams;
    /** Second media slot; by default it sits on top of Media A (outside = transparent). */
    mediaB: MediaParams;
    oscA: OscillatorParams;
    oscB: OscillatorParams;
    shapeA: ShapeParams;
    shapeB: ShapeParams;
    stairs: StairsParams;
    ribbons: RibbonsParams;
    colorMix: ColorMixParams;
    /** Live text (after Color mix in the default patch, off by default). */
    typography: TypographyParams;
    keyer: KeyerParams;
    /** Sabattier / solarisation (last in the default patch, off by default). */
    solarize: SolarizeParams;
    /** Fixed output stage: builds R/G/B from separate sources; neutral by default. */
    encoder: EncoderParams;
    /** Fixed stage: pixelate + slice (neutral by default, driven by triggers / routes). */
    break: BreakParams;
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
  patch: { order: [...DEFAULT_ORDER], inputs: {} },
  audio: audioDefaults(),
  mod: modDefaults(),
  lfos: lfoDefaults(),
  triggers: [],
  scenes: scenesDefaults(),
  modules: {
    mediaA: mediaDefaults(),
    mediaB: mediaDefaults({ outside: 'transparent' }),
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
    ribbons: ribbonsDefaults(),
    colorMix: colorMixDefaults(),
    typography: typographyDefaults(),
    keyer: keyerDefaults(),
    solarize: solarizeDefaults(),
    encoder: encoderDefaults(),
    break: breakDefaults(),
    glitch: glitchDefaults(),
    realMode: realModeDefaults(),
  },
});

export const state: AppState = defaultState();
