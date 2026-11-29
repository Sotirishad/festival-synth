// Keyer parameters — web version of the LZX FKG3 Keyer: cut one picture into another.
import type { ModuleParams } from '../../engine/types';
import type { MixMode } from '../common/mix';
import type { TapId } from '../common/taps';

/** The Keyer can't tap itself. */
type KeyerTap = Exclude<TapId, 'keyer'>;

export type KeyerBackground = 'black' | 'white' | 'colour' | KeyerTap;
export type KeySource = 'foreground' | 'background' | KeyerTap;
export type KeyMode = 'brightness' | 'red' | 'green' | 'blue' | 'colour';
export type KeyerView = 'composite' | 'matte';

export interface KeyerParams extends ModuleParams {
  /** What shows where the key is OFF. The foreground is always the incoming picture. */
  background: KeyerBackground;
  bgColour: string;
  /** Which picture decides the cut (SOURCE knob). */
  keySource: KeySource;
  /** Cut by brightness, one colour channel, or closeness to a colour (MODE knob + chroma key). */
  keyMode: KeyMode;
  keyColour: string;
  /** Where the cut happens (THRESHOLD knob). For colour keys: how far from the colour counts as "that colour". */
  threshold: number;
  /** Hard cut ↔ soft blended edge (SOFTNESS knob). */
  softness: number;
  invertKey: boolean;
  /** composite = the cut picture, matte = the key itself in black/white. */
  view: KeyerView;
  mixMode: MixMode;
  mixAmount: number;
}

export const keyerDefaults = (): KeyerParams => ({
  enabled: false,
  background: 'black',
  bgColour: '#1b1446',
  keySource: 'foreground',
  keyMode: 'brightness',
  keyColour: '#00ff00',
  threshold: 0.5,
  softness: 0.1,
  invertKey: false,
  view: 'composite',
  mixMode: 'replace',
  mixAmount: 1,
});

export const KEY_MODE_INDEX: Record<KeyMode, number> = { brightness: 0, red: 1, green: 2, blue: 3, colour: 4 };
