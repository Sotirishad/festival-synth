# SPEC — Visual Synth

## Goal
A browser video synthesizer that does what the LZX Dual Vision does, plus: audio reactivity,
typography, high-res export, presets, and sharing with a collaborator. Used to build a festival identity.

## 1. Video modules (signal chain)
> Fill in exact behaviour from the Dual Vision manual in `docs/reference/`.

| Module | What it does (web version) | Key params |
|---|---|---|
| Oscillator A / B | Generates waveforms across the frame (horizontal, vertical, radial) | waveform (sine/tri/saw/square), freq, phase, rate/drift, direction, sync |
| Shape A / B (DSG3) | H and V axis signals (built-in position or Oscillator A/B), folded and curved, combined into a shape | shape (diamond, square, cross, x-lines, circle, star), fill gradient/solid, threshold, softness, H/V source, fold H/V, curve H/V, x, y, width, height, repeat, rotation, spin, invert, level, offset, mix |
| Ribbons | Folds/slices a signal into bands (wavefolder-like) | count, width, fold amount, offset |
| Stairs | Quantizes a signal into steps | steps, smoothness, offset |
| Color mix | Turns grayscale signals into colour, blends layers | palette / RGB mapping, hue, sat, blend mode |
| Keyer | Cuts one layer into another by brightness or colour | threshold, softness, invert, source A/B |
| Encoder (output) | Colour space and gamma | hue, sat, gamma |
| Glitch (final stage, before Real mode) | Horizontal bands of the picture jump sideways and wrap around | chance, band size, size variation, shift, speed |
| Real mode (final stage, always last) | Analog artefacts of a real video signal | lines, scanlines, smear, ringing, chroma shift/bleed, jitter, flag, h-shift, v-roll, noise, streaks, master amount |

Inputs (later): webcam, video file, image file, **capture card (feed the real Dual Vision in)**.

## 2. Modulation (the "patch")
- Sources: Osc A/B, LFOs, audio bands, envelope follower, typography, mouse, MIDI
- Matrix: any source → any parameter, with amount (+/−) and smoothing
- Each connection is saved in the state JSON

## 3. Audio reactivity
- Input: microphone, audio file (drag & drop), later system/line-in
- Analysis per frame: **lows / mids / highs** (adjustable crossover Hz), overall level in dB,
  peak/onset (beat) detection, dominant frequency
- Each band has gain, threshold, attack, release (so motion feels smooth not jittery)
- Example behaviours: lows → shape size/break, highs → pixelation/glitch, beat → shape swap

## 4. Typography
- Text input, font upload (incl. variable fonts), size, tracking, leading, alignment
- Text is rendered to a texture and enters the chain like any other layer (can be keyed, coloured, modulated)
- Reactive effects: size/weight pulse, displacement/movement path, **break into pixels**
  (louder / higher frequency = more breakup), slice, scatter, stairs on glyphs
- Text can also be a modulation *source* (its mask drives other modules)

## 5. Output & export
- **Format** (top of the panel, decides the artwork's shape before you design):
  - Screen: HD, Full HD, 2K/QHD, 4K UHD, 8K
  - Web/social: Square 1:1, Portrait 4:5, Story/Reel 9:16, Link preview 1200×630, Web banner 1500×500
  - iPhone 6.1", Pro 6.3", Pro Max 6.9", SE · iPad mini, Air 11", Pro 11", Pro 13" (native screen pixels)
  - Print: A0–A6 (mm), with bleed (mm) and a trim line in the preview
  - Custom size in px or mm · portrait/landscape for everything · DPI/PPI (72–2400)
- Stills: PNG at the Format size (DPI saved in the file); formats over 8192 px per side render in tiles
- **Export** (panel section under Format): PNG (lossless, DPI in file) · JPEG (quality, DPI in file) · PDF (exact
  page size incl. bleed, TrimBox) · MP4 (H.264 via WebCodecs + mediabunny, frame-exact) · GIF (gifenc, 2–256 colours)
  — video settings: duration, fps, size 100/50/25 %; progress + cancel
- Video: real-time recording (WebM) still to do
- Seamless loop option

## 6. Presets & collaboration
- Save / load presets as JSON files and as shareable links
- Hosted online so a colleague opens the same URL
- Phase 2 (optional): live shared session

## 7. Festival layer
- Locked brand palette + fonts preset
- Format templates for posters, socials, screens
