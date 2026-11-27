# ROADMAP — current task = first unchecked box

## Phase 0 — Setup
- [x] Vite + TypeScript project, push to GitHub
- [x] Full-screen WebGL2 canvas with render loop and FPS counter
- [x] Central state object + Tweakpane panel bound to it

## Phase 1 — Core video engine
- [ ] Render-pass chain (framebuffers) so modules can be stacked
- [ ] Oscillator A
- [ ] Oscillator B + sync/mix between A and B
- [ ] Shape A / B
- [ ] Stairs
- [ ] Ribbons
- [ ] Color mix
- [ ] Keyer
- [ ] Encoder / output stage
- [ ] Simple patch UI: choose which module feeds which

## Phase 2 — Modulation + audio
- [ ] LFOs + mod matrix (source → param, amount, smoothing)
- [ ] Mic + audio file input
- [ ] Band analysis (lows/mids/highs, dB, beat detection) with visual meters
- [ ] Audio bands as mod sources
- [ ] Reactive "break" behaviours (pixelate, glitch, shape swap)

## Phase 3 — Typography
- [ ] Text layer rendered to texture, font upload
- [ ] Size/weight/position as modulatable params
- [ ] Pixel-break / slice / scatter effects driven by audio
- [ ] Text as a modulation source

## Phase 4 — Export
- [ ] Hi-res still export (custom size)
- [ ] Real-time video recording
- [ ] Offline high-quality render → MP4, loop option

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
