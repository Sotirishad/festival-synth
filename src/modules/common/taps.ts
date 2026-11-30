// Modules whose output can be "tapped" (patched) into later modules, like an output jack.
// Order = chain order. A tap only works if that module is on and comes earlier in the chain.

export const TAP_SOURCES = {
  mediaA: 'Media A',
  mediaB: 'Media B',
  oscA: 'Oscillator A',
  oscB: 'Oscillator B',
  shapeA: 'Shape A',
  shapeB: 'Shape B',
  stairs: 'Stairs',
  ribbons: 'Ribbons',
  colorMix: 'Color mix',
  typography: 'Typography',
  keyer: 'Keyer',
  solarize: 'Solarize',
} as const;
export type TapId = keyof typeof TAP_SOURCES;

export const isTap = (v: string): v is TapId => v in TAP_SOURCES;

/** Dropdown options "tap: Shape A (must be on)" → id, optionally leaving some out (e.g. the module itself). */
export function tapOptions(exclude: TapId[] = []): Record<string, TapId> {
  const opts: Record<string, TapId> = {};
  for (const [id, label] of Object.entries(TAP_SOURCES) as [TapId, string][]) {
    if (!exclude.includes(id)) opts[`tap: ${label} (must be on)`] = id;
  }
  return opts;
}
