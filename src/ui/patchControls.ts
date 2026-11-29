// "position" and "input" controls at the top of every patchable module's section.

import type { FolderApi } from 'tweakpane';
import { tapOptions, type TapId } from '../modules/common/taps';
import type { AppState, PatchInput } from '../state/state';

/** Move a module to a new 1-based position in the chain (others shift). */
export function moveInOrder(order: TapId[], id: TapId, position: number): void {
  const from = order.indexOf(id);
  if (from < 0) return;
  order.splice(from, 1);
  order.splice(Math.max(0, Math.min(order.length, position - 1)), 0, id);
}

export function addPatchControls(
  folder: FolderApi,
  state: AppState,
  id: TapId,
  onReorder: () => void,
): void {
  const patch = state.patch;
  const proxy = {
    get position() {
      return patch.order.indexOf(id) + 1;
    },
    set position(n: number) {
      if (n === patch.order.indexOf(id) + 1) return;
      moveInOrder(patch.order, id, n);
      setTimeout(onReorder, 0); // rebuild the panel after this change event has finished
    },
    get input(): PatchInput {
      return patch.inputs[id] ?? 'chain';
    },
    set input(v: PatchInput) {
      if (v === 'chain') delete patch.inputs[id];
      else patch.inputs[id] = v;
    },
  };

  const positions = Object.fromEntries(patch.order.map((_, i) => [String(i + 1), i + 1]));
  folder.addBinding(proxy, 'position', { label: 'position', options: positions });
  folder.addBinding(proxy, 'input', {
    label: 'input',
    options: { 'previous in chain': 'chain', 'nothing (black)': 'black', ...tapOptions([id]) },
  });
}
