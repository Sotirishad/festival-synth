# SPEC — Visual Synth

## Goal
A browser video synthesizer that does what the LZX Dual Vision does, plus: audio reactivity,
typography, high-res export, presets, and sharing with a collaborator. Used to build a festival identity.

## 1. Video modules (signal chain)
> Fill in exact behaviour from the Dual Vision manual in `docs/reference/`.

| Module | What it does (web version) | Key params |
|---|---|---|
| Oscillator A / B | Generates waveforms across the frame (horizontal, vertical, radial) | waveform (sine/tri/saw/square), freq, phase, rate/drift, direction, sync |
| Shape A / B | Geometric shapes from distance fields | type (circle, rect, diamond, star…), size, softness, position, rotation |
| Ribbons | Folds/slices a signal into bands (wavefolder-like) | count, width, fold amount, offset |
| Stairs | Quantizes a signal into steps | steps, smoothness, offset |
| Color mix | Turns grayscale signals into colour, blends layers | palette / RGB mapping, hue, sat, blend mode |
| Keyer | Cuts one layer into another by brightness or colour | threshold, softness, invert, source A/B |
| Encoder (output) | Final stage: colour space, gamma, optional "analog" look | hue, sat, gamma, scanlines, chroma bleed, noise (all toggleable) |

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
- Stills: PNG at custom size (up to 4K/8K), aspect presets (1:1, 4:5, 9:16, 16:9, A-series poster)
- Video: real-time recording (WebM) + high-quality offline render (frame-by-frame → MP4)
- Seamless loop option

## 6. Presets & collaboration
- Save / load presets as JSON files and as shareable links
- Hosted online so a colleague opens the same URL
- Phase 2 (optional): live shared session

## 7. Festival layer
- Locked brand palette + fonts preset
- Format templates for posters, socials, screens
