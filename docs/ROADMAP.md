# ROADMAP — current task = first unchecked box

## Phase 0 — Setup
- [x] Vite + TypeScript project, push to GitHub
- [x] Full-screen WebGL2 canvas with render loop and FPS counter
- [x] Central state object + Tweakpane panel bound to it

## Phase 1 — Core video engine
- [x] Render-pass chain (framebuffers) so modules can be stacked
- [x] Oscillator A
- [x] Real mode (analog artefacts: lines, smear, ringing, chroma, jitter, sync, noise)
- [x] Glitch (block bands jumping sideways, separate from Real mode)
- [x] Oscillator B + sync/mix between A and B
- [x] Shape A / B
- [x] Stairs
- [x] Ribbons
- [x] Color mix
- [x] Keyer
- [x] Encoder / output stage
- [x] Simple patch UI: choose which module feeds which (position + input per module, live patch diagram)

## Phase 2 — Audio reactivity ✅ complete (dedicated **Audio** menu at the bottom of the panel, under the video modules)
Sound drives shapes, colours, effects and transitions through lows, mids, highs, level (dB) and
dominant frequency. Audio is only ever a *modulation source*: it never gets wired into a module directly.
- [x] 1. Audio input + analysis + live meters: microphone / audio file / built-in test signal →
      lows, mids, highs (adjustable crossovers), level in dB, dominant frequency, beat; gain + attack/release per band
- [x] 2. Mod matrix: route any audio signal → any numeric control (shapes, colours, effects, Keyer threshold…),
      amount ±, range, smoothing; base values stay in state, modulation is applied on top each frame
- [x] 3. LFOs as extra mod sources (sine / triangle / saw / square / random, rate, sync to beat)
- [x] 4. Triggers: beat / threshold crossings → discrete changes (next shape / waveform / palette, glitch burst,
      colour flip) + reactive "break" behaviours (pixelate, slice, shape swap)
- [x] 5. Transitions: scene snapshots (A/B) with beat-synced or audio-driven crossfade / morph
- [x] 6. Audio-synced export: render MP4 frame by frame from an audio file's analysis and include the soundtrack

## Phase 3 — Image & video input (JPEG, PNG, SVG, MP4 — no PDF) ✅ complete
Pictures and video clips become sources in the rack: a **Media** module you patch like any other
(position in the chain, input, taps, diagram). Everything it has can be moved by routes, LFOs, triggers and scenes,
and it exports at full quality. Only JPEG, PNG, SVG and MP4 are accepted; PDF is deliberately not supported.
- [x] 1. Media A — still images (JPEG / PNG / SVG): load button + drag & drop, fit / fill / stretch / tile, position,
      scale, rotation, mirror, colour adjust, transparency, mix with the incoming picture; joins the patch, taps,
      diagram and mod matrix; SVG stays sharp at any export size
- [x] 2. MP4 video in the Media module: play / pause / loop / speed / in–out points, live preview, and frame-exact
      MP4/GIF/still export (each frame decoded at its exact time, never screen-recorded)
- [x] 3. The video's own sound: use an MP4's audio track as an Audio-menu source (live reactivity, synced export
      and soundtrack), plus playback position / speed as mod and trigger targets (scrub, jump on beat, freeze)
- [x] 4. Media B + media sets: a second slot, and several images/clips per slot that triggers or scenes can step
      through (next / random image on the beat)

## Phase 3b — Solarize (extra module, requested after Phase 3)
A darkroom **Sabattier / solarisation** module in the patch: partial tone reversal, Mackie lines (the bright halo or
dark contour where the reversal happens), duotone colour, one-click looks, and every control movable by sound.
- [x] 1. Solarize module: WebGL tone-reversal curve (threshold, amount, folds, phase / drift, per-channel), Mackie lines
      (edge along the reversal contour, width in frame fractions, glow, white / black / colour), colour (mono / keep /
      duotone), mix; one-click presets (Sabattier Silver, Mackie Line, Acid Contour, Negative Pulse, Chrome Fold) +
      "add suggested sound routes"; all controls are mod / trigger / scene targets

## Phase 4 — Typography
A toggleable **Typography** module in the rack: live text over Media A and the synth modules, with crisp letterforms
in a Clean Motion mode and a Break mode where sound and video tear the text apart.
- [x] 1. Typography module · font library, styling & Clean Motion: live text (multi-line), font picker (curated
      built-in fonts + upload .ttf / .otf / .woff / .woff2 + system-font button with fallback), size, tracking,
      leading, alignment, position, Regular / Bold, Italic, Fill / Outline, colours, mix; text rendered at the
      render size (crisp in 4K / print); Clean Motion: scale pulse, bounce, sway, tracking (via audio routes +
      "add suggested sound routes") and paths (straight / wave / orbit / follow Oscillator A or any tap);
      all controls are mod / trigger / scene targets
      *(was: "text layer rendered to texture, font upload" + "size/weight/position as modulatable params")*
- [x] 2. Break mode · Pixel / Scanline shatter (+ scatter): louder / higher = more breakup; break targets + beat triggers
- [x] 3. Break mode · Video displacement (text warped or masked by Media A / any tap) and Sound slice / RGB fracture
      *(was: "pixel-break / slice / scatter effects driven by audio", split over Tasks 2–3)*
- [ ] 4. Text as a modulation source (its mask drives other modules)

## Phase 5 — Export
- [x] Artwork formats (digital + print presets, orientation, DPI/PPI, bleed) — Format section at top of panel
- [x] Hi-res still export (PNG/JPEG with DPI, print PDF with trim box) — Export section under Format
- [ ] Real-time video recording
- [x] Offline high-quality render → MP4 + GIF (frame-exact)
- [ ] Seamless loop option for MP4/GIF
- [ ] Tiled export for A1/A0 at 300 dpi (now capped at 8192 px ≈ 175 dpi for A0)

## Phase 6 — Presets, sharing, deploy
- [x] Save/load projects (.fsynth: settings JSON + optional media, Project folder, ⌘S)
- [ ] Share via link
- [ ] Deploy to Vercel/Netlify, test with colleague
- [ ] MIDI controller mapping (optional)
- [ ] Live camera / capture-card input (optional; image and video files moved to Phase 3)

## Phase 7 — Festival identity
- [ ] Brand preset (palette, fonts)
- [ ] Format templates
- [ ] Performance pass (stable 60 fps at 1080p)
