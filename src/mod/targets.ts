// Automatic list of modulation targets: every numeric slider inside a module section registers
// itself (with its real range and the slider's curve) while the panel is being built.
// New modules therefore show up as targets without any extra work.

import type { FolderApi } from 'tweakpane';

export interface ModTarget {
  /** 'shapeA.scale' */
  path: string;
  moduleId: string;
  key: string;
  /** 'Shape A · size' */
  label: string;
  min: number;
  max: number;
  /** Slider position 0–1 ↔ real value (matches the slider's own curve). */
  toNorm(v: number): number;
  fromNorm(n: number): number;
}

/** A dropdown (for trigger steps: next / previous / random). */
export interface ChoiceTarget {
  path: string;
  moduleId: string;
  key: string;
  label: string;
  values: unknown[];
  /** Option names, same order as `values`. */
  names: string[];
}
/** An on/off switch (for trigger toggles). */
export interface SwitchTarget {
  path: string;
  moduleId: string;
  key: string;
  label: string;
}

const targets = new Map<string, ModTarget>();
const choices = new Map<string, ChoiceTarget>();
const switches = new Map<string, SwitchTarget>();
let current: { id: string; label: string; params: object } | null = null;

/** Called by the panel around building one module's folder. */
export function beginModule(id: string, label: string, params: object) {
  current = { id, label, params };
}
export function endModule() {
  current = null;
}

export const listTargets = (): ModTarget[] => [...targets.values()];
export const getTarget = (path: string): ModTarget | undefined => targets.get(path);
export const listChoices = (): ChoiceTarget[] => [...choices.values()];
export const getChoice = (path: string): ChoiceTarget | undefined => choices.get(path);
export const listSwitches = (): SwitchTarget[] => [...switches.values()];
export const getSwitch = (path: string): SwitchTarget | undefined => switches.get(path);

/** A slider that isn't part of a module (e.g. the scenes crossfader), linear range. */
export function registerExtraTarget(path: string, label: string, min: number, max: number) {
  const [moduleId, key] = path.split('.');
  targets.set(path, {
    path, moduleId, key, label, min, max,
    toNorm: (v) => (v - min) / (max - min),
    fromNorm: (n) => min + n * (max - min),
  });
}

/** "label (Sub-folder)" when the control sits in a sub-folder of the module. */
function fullLabel(label: string, folderTitle?: string): string {
  return folderTitle && current && folderTitle !== current.label ? `${label} (${folderTitle})` : label;
}

function registerChoice(obj: object, key: string, label: string, options: Record<string, unknown>, folderTitle?: string) {
  if (!current || obj !== current.params) return;
  const path = `${current.id}.${key}`;
  choices.set(path, {
    path, moduleId: current.id, key,
    label: `${current.label} · ${fullLabel(label, folderTitle)}`,
    values: Object.values(options),
    names: Object.keys(options),
  });
}

function registerSwitch(obj: object, key: string, label: string, folderTitle?: string) {
  if (!current || obj !== current.params) return;
  const path = `${current.id}.${key}`;
  switches.set(path, { path, moduleId: current.id, key, label: `${current.label} · ${fullLabel(label, folderTitle)}` });
}

/** Register a slider as a target (ignored unless it belongs to the module being built). */
export function registerTarget(
  obj: object,
  key: string,
  label: string,
  min: number,
  max: number,
  curve?: { toNorm(v: number): number; fromNorm(n: number): number },
  /** Title of the folder the slider sits in; sub-folders are added in brackets, e.g. "contrast (Red)". */
  folderTitle?: string,
) {
  if (!current || obj !== current.params || !(max > min)) return;
  label = fullLabel(label, folderTitle);
  const lin = { toNorm: (v: number) => (v - min) / (max - min), fromNorm: (n: number) => min + n * (max - min) };
  const path = `${current.id}.${key}`;
  targets.set(path, { path, moduleId: current.id, key, label: `${current.label} · ${label}`, min, max, ...(curve ?? lin) });
}

/** Make every plain numeric slider added to this folder (and its sub-folders) register itself. */
export function trackFolder(folder: FolderApi): FolderApi {
  const addBinding = folder.addBinding.bind(folder);
  folder.addBinding = ((obj: Record<string, unknown>, key: string, opts?: Record<string, unknown>) => {
    const b = addBinding(obj as never, key as never, opts as never);
    const label = (opts?.label as string) ?? key;
    if (opts?.readonly) return b;
    if (opts?.options && typeof opts.options === 'object') {
      registerChoice(obj, key, label, opts.options as Record<string, unknown>, folder.title);
    } else if (typeof obj[key] === 'boolean') {
      registerSwitch(obj, key, label, folder.title);
    } else if (typeof obj[key] === 'number' && opts && typeof opts.min === 'number' && typeof opts.max === 'number') {
      registerTarget(obj, key, label, opts.min, opts.max, undefined, folder.title);
    }
    return b;
  }) as FolderApi['addBinding'];
  const addFolder = folder.addFolder.bind(folder);
  folder.addFolder = ((o: Parameters<FolderApi['addFolder']>[0]) => trackFolder(addFolder(o))) as FolderApi['addFolder'];
  return folder;
}
