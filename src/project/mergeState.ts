// Opening a project: the saved settings are laid over today's defaults, so a file from an older version
// still opens (anything it doesn't know gets its default) and junk in the file can't break the synth.
// Then the result is copied INTO the live state object, which the whole app holds on to.

import { makeRoute } from '../mod/types';
import { makeTrigger } from '../mod/triggers';
import { DEFAULT_ORDER, defaultState, type AppState } from '../state/state';

type Json = unknown;
const isObj = (x: Json): x is Record<string, Json> => !!x && typeof x === 'object' && !Array.isArray(x);
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Lists whose items get their own defaults (they start empty, so there is no default item to copy). */
const ITEM_DEFAULTS: Record<string, () => Json> = {
  'mod.routes': () => makeRoute(),
  triggers: () => makeTrigger(),
  'scenes.list': () => ({ id: '', name: 'Scene', ...clone({ modules: defaultState().modules, patch: defaultState().patch }) }),
};

/** `loaded` laid over `def`: same shape as the defaults, values from the file where they have the right type. */
function overlay(def: Json, loaded: Json, path: string): Json {
  if (Array.isArray(def)) {
    if (!Array.isArray(loaded)) return clone(def);
    const item = ITEM_DEFAULTS[path];
    return loaded.map((v, i) => {
      const template = item ? item() : def[i] ?? def[0];
      return template === undefined ? clone(v) : overlay(template, v, `${path}[]`);
    });
  }
  if (isObj(def)) {
    if (!isObj(loaded)) return clone(def);
    // An open record (e.g. patch inputs: only the changed jacks are listed) takes what the file has.
    if (Object.keys(def).length === 0) return clone(loaded);
    const out: Record<string, Json> = {};
    for (const k of Object.keys(def)) out[k] = k in loaded ? overlay(def[k], loaded[k], path ? `${path}.${k}` : k) : clone(def[k]);
    return out;
  }
  return typeof loaded === typeof def ? loaded : def;
}

/** Every module in the patch exactly once (modules added after the file was saved go at the end). */
function fixOrder(patch: AppState['patch']) {
  const known = patch.order.filter((id, i) => DEFAULT_ORDER.includes(id) && patch.order.indexOf(id) === i);
  patch.order = [...known, ...DEFAULT_ORDER.filter((id) => !known.includes(id))];
}

/** A complete, valid state from a saved one. */
export function stateFromFile(saved: Json): AppState {
  const s = overlay(defaultState(), saved, '') as AppState;
  fixOrder(s.patch);
  for (const scene of s.scenes.list) fixOrder(scene.patch);
  return s;
}

/** Copy `next` into `live` in place: objects keep their identity, keys that `next` lacks are removed. */
export function copyInto(live: Record<string, Json>, next: Record<string, Json>): void {
  for (const k of Object.keys(live)) if (!(k in next)) delete live[k];
  for (const [k, v] of Object.entries(next)) {
    const cur = live[k];
    if (isObj(cur) && isObj(v)) copyInto(cur, v);
    else if (Array.isArray(cur) && Array.isArray(v)) cur.splice(0, cur.length, ...clone(v));
    else live[k] = clone(v);
  }
}
