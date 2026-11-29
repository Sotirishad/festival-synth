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
