// Scene engine: "go to" transitions (morph in time, optionally starting on the beat),
// auto-play through the scenes, and the A/B crossfader view.

import { registerExtraTarget } from '../mod/targets';
import type { AppState } from '../state/state';
import { applyInPlace, applyPatchInPlace, clone, morphModules, type Modules } from './morph';
import { newSceneId, MAX_SCENES, type Scene } from './types';

interface Hooks {
  /** Update the panel controls (values changed during a morph). */
  refresh(): void;
  /** Rebuild the panel (the patch order changed). */
  rebuild(): void;
  /** Current tempo: detected BPM, or the test-signal BPM when there's no beat. */
  bpm(): number;
  /** Clock in ms: the real clock live, the video's time during export. */
  now(): number;
}

interface Transition {
  from: { modules: Modules; patch: AppState['patch'] };
  to: Scene;
  waiting: boolean;
  /** Wall-clock start (ms), so the length is exact even when the preview draws few frames. */
  startedAt: number;
  duration: number;
  patchDone: boolean;
}

const ease = (t: number, curve: string) => (curve === 'smooth' ? t * t * (3 - 2 * t) : t);

export function createSceneEngine(state: AppState, hooks: Hooks) {
  // The crossfader is a normal slider target for routes / LFOs / trigger bursts.
  registerExtraTarget('scenes.crossfade', 'Scenes · crossfade', 0, 1);

  let tr: Transition | null = null;
  let currentId = '';
  let lastBeat = -1;
  // Internal beat clock at the test-signal BPM, used when no beats are being detected
  // (so auto-play and "start on next beat" also work without music, like the LFOs).
  let lastDetectedAt = -Infinity;
  let lastUpdateAt = hooks.now();
  let beatPhase = 0;
  let autoBeats = 0;
  let refreshTimer = 0;
  let lastBase: { modules: Modules; patch: AppState['patch'] } = { modules: state.modules, patch: state.patch };
  const sc = () => state.scenes;
  const find = (id: string) => sc().list.find((s) => s.id === id);

  function finish(t: Transition) {
    applyInPlace(state.modules, clone(t.to.modules)); // exact end values
    const reordered = applyPatchInPlace(state.patch, t.to.patch);
    tr = null;
    if (reordered) hooks.rebuild();
    else hooks.refresh();
  }

  const engine = {
    /** Morph from the current look to a scene, with the Transition settings. */
    goTo(id: string) {
      const to = find(id);
      if (!to) return;
      sc().crossfader.enabled = false; // a "go to" takes over from the crossfader
      currentId = id;
      const tset = sc().transition;
      const secs = tset.unit === 'beats' ? (tset.length * 60) / Math.max(1, hooks.bpm()) : tset.length;
      const t: Transition = {
        from: { modules: clone(state.modules), patch: clone(state.patch) },
        to: clone(to),
        waiting: tset.start === 'beat',
        startedAt: hooks.now(),
        duration: secs,
        patchDone: false,
      };
      if (secs <= 0 && !t.waiting) return finish(t);
      tr = t;
    },

    /** Save the look currently on screen (without modulation) as a new scene, or into an existing one. */
    save(intoId?: string): Scene | undefined {
      const look = { modules: clone(lastBase.modules), patch: clone(lastBase.patch) };
      if (intoId) {
        const s = find(intoId);
        if (s) Object.assign(s, look);
        return s;
      }
      if (sc().list.length >= MAX_SCENES) return undefined;
      const s: Scene = { id: newSceneId(), name: `Scene ${sc().list.length + 1}`, ...look };
      sc().list.push(s);
      currentId = s.id;
      return s;
    },

    /** Call every frame (real time). */
    update(dt: number, beatCount: number) {
      const now = hooks.now();
      const wall = Math.min(1, (now - lastUpdateAt) / 1000);
      lastUpdateAt = now;
      let newBeats = lastBeat < 0 ? 0 : Math.max(0, beatCount - lastBeat);
      lastBeat = beatCount;
      if (newBeats > 0) {
        lastDetectedAt = now;
        beatPhase = 0;
      } else if (now - lastDetectedAt > 2000) {
        beatPhase += (wall * hooks.bpm()) / 60;
        const whole = Math.floor(beatPhase);
        newBeats += whole;
        beatPhase -= whole;
      }

      if (tr) {
        if (tr.waiting && newBeats > 0) {
          tr.waiting = false;
          tr.startedAt = hooks.now();
        }
        if (!tr.waiting) {
          const elapsed = (hooks.now() - tr.startedAt) / 1000;
          const t = tr.duration > 0 ? Math.min(1, elapsed / tr.duration) : 1;
          if (t >= 1) finish(tr);
          else {
            const e = ease(t, sc().transition.curve);
            applyInPlace(state.modules, morphModules(tr.from.modules, tr.to.modules, e, state.modules));
            if (e >= 0.5 && !tr.patchDone) {
              tr.patchDone = true;
              if (applyPatchInPlace(state.patch, tr.to.patch)) hooks.rebuild();
            }
            refreshTimer += dt;
            if (refreshTimer > 0.1) {
              refreshTimer = 0;
              hooks.refresh();
            }
          }
        }
      }

      // Auto-play: every N bars, go to the next (or a random) scene.
      const ap = sc().autoplay;
      const list = sc().list;
      if (ap.enabled && list.length > 1) {
        autoBeats += newBeats;
        if (autoBeats >= ap.everyBars * 4) {
          autoBeats = 0;
          const i = list.findIndex((s) => s.id === currentId);
          let next = (i + 1) % list.length;
          if (ap.order === 'random') {
            next = Math.floor(Math.random() * (list.length - 1));
            if (next >= i) next++;
          }
          engine.goTo(list[next].id);
        }
      } else autoBeats = 0;
    },

    /**
     * The look the renderer starts from: your settings, or — with the crossfader on — the blend of
     * scenes A and B (your settings are left untouched). `offset` = modulation of the crossfade.
     */
    base(offset: number): { modules: Modules; patch: AppState['patch'] } {
      const cf = sc().crossfader;
      const a = find(cf.a), b = find(cf.b);
      if (cf.enabled && a && b) {
        const x = Math.min(1, Math.max(0, cf.value + offset));
        lastBase = { modules: morphModules(a.modules, b.modules, x, state.modules), patch: x < 0.5 ? a.patch : b.patch };
      } else lastBase = { modules: state.modules, patch: state.patch };
      return lastBase;
    },

    get status(): string {
      if (tr) {
        if (tr.waiting) return `waiting for the next beat → ${tr.to.name}`;
        const p = (hooks.now() - tr.startedAt) / 1000 / Math.max(1e-6, tr.duration);
        return `morphing → ${tr.to.name} (${Math.round(Math.min(1, p) * 100)} %)`;
      }
      const cf = sc().crossfader;
      if (cf.enabled && find(cf.a) && find(cf.b)) return `crossfader: ${find(cf.a)!.name} ⟷ ${find(cf.b)!.name}`;
      const ap = sc().autoplay;
      if (ap.enabled && sc().list.length > 1) return `auto-play: next change in ${ap.everyBars * 4 - autoBeats} beats`;
      const cur = find(currentId);
      return cur ? `on ${cur.name}` : sc().list.length ? 'idle' : 'no scenes yet — save the current look';
    },
  };
  return engine;
}

export type SceneEngine = ReturnType<typeof createSceneEngine>;
