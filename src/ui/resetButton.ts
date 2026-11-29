// "back to default" button for any panel section: puts every setting back to its starting
// value, optionally keeping some (e.g. a module's on/off switch), then updates the sliders.

import type { FolderApi } from 'tweakpane';

export function addResetButton<T extends object>(
  folder: FolderApi,
  target: T,
  defaults: () => T,
  opts: { keep?: (keyof T)[]; after?: () => void } = {},
): void {
  folder.addButton({ title: 'back to default' }).on('click', () => {
    const kept = Object.fromEntries((opts.keep ?? []).map((k) => [k, target[k]]));
    Object.assign(target, defaults(), kept);
    opts.after?.();
    folder.refresh();
  });
}
