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

## Phase 3 — Typography
- [ ] Text layer rendered to texture, font upload
- [ ] Size/weight/position as modulatable params
- [ ] Pixel-break / slice / scatter effects driven by audio
- [ ] Text as a modulation source

## Phase 4 — Export
- [x] Artwork formats (digital + print presets, orientation, DPI/PPI, bleed) — Format section at top of panel
- [x] Hi-res still export (PNG/JPEG with DPI, print PDF with trim box) — Export section under Format
- [ ] Real-time video recording
- [x] Offline high-quality render → MP4 + GIF (frame-exact)
- [ ] Seamless loop option for MP4/GIF
- [ ] Tiled export for A1/A0 at 300 dpi (now capped at 8192 px ≈ 175 dpi for A0)

## Phase 5 — Presets, sharing, deploy
- [ ] Save/load preset JSON
- [ ] Share via link
- [ ] Deploy to Vercel/Netlify, test with colleague
- [ ] MIDI controller mapping (optional)
- [ ] Video/camera/capture-card input (optional)

## Phase 6 — Festival identity
- [ ] Brand preset (palette, fonts)
- [ ] Format templates
- [ ] Performance pass (stable 60 fps at 1080p)
