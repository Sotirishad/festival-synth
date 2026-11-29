// Mix modes shared by every module that layers itself over the incoming image.
import type { FolderApi } from 'tweakpane';

export type MixMode = 'replace' | 'crossfade' | 'add' | 'multiply' | 'difference' | 'lighten' | 'darken';

export const MIX_MODE_INDEX: Record<MixMode, number> = {
  replace: 0, crossfade: 1, add: 2, multiply: 3, difference: 4, lighten: 5, darken: 6,
};

/** Adds a collapsed "Mix" sub-folder (mode + amount) for params with mixMode / mixAmount. */
export function addMixControls(folder: FolderApi, p: { mixMode: MixMode; mixAmount: number }): void {
  const mix = folder.addFolder({ title: 'Mix', expanded: false });
  mix.addBinding(p, 'mixMode', {
    label: 'mode',
    options: Object.fromEntries(Object.keys(MIX_MODE_INDEX).map((k) => [k, k])),
  });
  mix.addBinding(p, 'mixAmount', { label: 'amount', min: 0, max: 1 });
}
