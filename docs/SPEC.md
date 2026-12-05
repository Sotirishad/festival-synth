# SPEC — Visual Synth

## Goal
A browser video synthesizer that does what the LZX Dual Vision does, plus: audio reactivity,
typography, high-res export, presets, and sharing with a collaborator. Used to build a festival identity.

## 1. Video modules (signal chain)
> Fill in exact behaviour from the Dual Vision manual in `docs/reference/`.

| Module | What it does (web version) | Key params |
|---|---|---|
| Media A / Media B (first in the chain, both off by default; B sits on top of A: outside = transparent) | Your own picture (JPEG / PNG / SVG) or clip (MP4) — no PDF. Each slot holds a **set** of up to 16 files (load… one or several, add to set…, remove item, clear set); **item** (dropdown 1…N) picks the one on show — triggers can step it (next / random on the beat), scenes store it. All items are pre-loaded (instant switching); a clip coming on starts at its start point. Clips: play (switch), speed 1/16–16×, loop (off = hold last frame), start / end as fractions of the clip, restart, **cue** 1–8 (jump to 8 even points across start → end; triggers can step it on the beat); muted unless Audio → source is *video sound*; Output → paused also pauses the clip. Fit / fill / stretch / fit width / fit height, outside = black / repeat / mirror repeat / transparent; transparency of PNG/SVG shows the incoming picture. SVG is re-drawn at the size being rendered (sharp at any export size). The file stays on this computer and is not saved in the state | fit, outside, x, y, scale, rotation, spin, mirror H/V, brightness, contrast, saturation, hue, black & white, invert, use transparency, level, mix · item · video: play, speed, loop, start, end, cue |
| Oscillator A / B | Generates waveforms across the frame (horizontal, vertical, radial) | waveform (sine/tri/saw/square), freq, phase, rate/drift, direction, sync |
| Shape A / B (DSG3) | H and V axis signals (built-in position or Oscillator A/B), folded and curved, combined into a shape | shape (diamond, square, cross, x-lines, circle, star), fill gradient/solid, threshold, softness, H/V source, fold H/V, curve H/V, x, y, width, height, repeat, rotation, spin, invert, level, offset, mix |
| Ribbons | Picks a brightness window (center/span), stretches it into a ramp; outputs ramp up/down, key, D0–D2 bits or bits → RGB (8 flat colours) | output, bit order, center, span, sweep, repeat, softness, outside (black/original/white), enable (always / osc A / osc B) + invert (EN̄), invert, level, mix |
| Stairs | Cuts each colour channel of the incoming image into N bands | mode (steps / ramps / folds / lines), steps 1–256, phase, flow, gain, offset, smooth, line width, anti-alias, invert, level, mix |
| Color mix | Colours the incoming picture: palette gradient map (2–5 colour stops), rainbow, or RGB matrix (Matrix Mixer) | mode, colours c1–c5 + count, blend smooth/hard, repeat, shift, flow, keep brightness, 3×3 matrix, hue, saturation, contrast, brightness, mix |
| Typography (patchable, after Color mix in the default patch, off by default) | Live text over everything above it: curated built-in fonts, uploaded font files, system fonts; drawn at the render size (crisp at any export size). Clean Motion (scale pulse, bounce, sway, tracking; paths straight / wave / orbit / follow a tap) and, from Phase 4 · 2, Break mode (pixel / scanline shatter, video displacement, sound slice / RGB fracture). See §4 | text, font, size, tracking, leading, align, x, y, rotation, bold, italic, fill / outline, outline width, colours · motion: scale, bounce, sway, tracking, path, path amount, path speed, follow source · mix |
| Solarize (patchable, last in the default patch, off by default) | Darkroom Sabattier effect on everything above it (Media A/B, oscillators, shapes…): tones past a threshold reverse; Mackie lines trace the contour where they reverse (bright halo like a solarised print, or a dark line); colour as mono silver, the picture's own colours (per-channel = psychedelic), a duotone gradient, a **multi-colour** gradient (2–5 colours, smooth or in flat poster bands) or a **spectrum** (tones → colour wheel; hue shift / range / saturation). One-click presets: Sabattier Silver, Mackie Line, Acid Contour, Negative Pulse, Sunset Bands, Spectrum Melt, Chrome Fold (+ "add suggested sound routes") | curve: threshold, amount, folds, phase, drift, softness, per channel · lines: Mackie lines, width, glow, strength, colour mode + colour · colour: mode, shadow / highlight colours, colours 2–5 + colour 1–5, bands, hue shift, hue range, saturation, contrast, brightness, negative · mix |
| Keyer (FKG3) | Cuts the incoming picture (foreground) into a background, using a key from any picture | background (black / white / colour / tap of an earlier module), key from (foreground / background / tap), key mode (brightness / red / green / blue / colour), key colour, threshold, softness, invert key, view (composite / key matte), mix |
| Encoder (ESG3, fixed output stage) | Builds R, G, B from separate sources ("cables"), each with contrast (gain) and brightness (offset); then master finishing. Neutral and on by default | per channel: source (incoming / incoming brightness / tap / off), contrast −4…4, brightness ±1 · master: monochrome, contrast, brightness, gamma, saturation |
| Break (fixed stage after the Encoder; neutral by default) | Pixelate (blocks in frame fractions) + slices: **direction** vertical (columns slide up/down), horizontal (rows slide sideways) or both (criss-cross); meant to be driven by triggers / routes | pixelate, slice, slices, slice speed · direction |
| Glitch (final stage, before Real mode) | Horizontal bands of the picture jump sideways and wrap around | chance, band size, size variation, shift, speed |
| Real mode (final stage, always last) | Analog artefacts of a real video signal | lines, scanlines, smear, ringing, chroma shift/bleed, jitter, flag, h-shift, v-roll, noise, streaks, master amount |

Inputs: image files (Media A, Phase 3 · 1) · MP4 video (Media A, Phase 3 · 2) · later: webcam, **capture card (feed the real Dual Vision in)**.

## 2. Patch (signal routing)
- Modules run in a chain whose **order** you choose (`position` in each module section).
- Each module's **input** = previous in chain (default) · nothing (black) · **tap** of any earlier, enabled module.
- Keyer (background / key) and Encoder (R/G/B) can also tap earlier modules.
- Fixed output stage after the patch: Encoder → Break → Glitch → Real mode.
- Drag & drop anywhere on the window: pictures / clips → Media B if only its section is open, else Media A (several files = a set,
  Shift = add to the set); audio → Audio menu; anything else → a short message.
- A live **patch diagram** (Patch section) shows boxes and cables. "reset patch" restores the default order and inputs.

## 2a. Scenes (Scenes section, after Patch)
- Up to **8 scenes**. A scene = every module's settings + the patch (not format/export/audio/routes/LFOs/triggers).
  Save current look (as new, or into a slot), rename, delete.
- **Go to** = morph from the current look: length in beats or seconds (0 = cut), curve smooth / linear, start now or on
  the next beat. Numbers glide along each slider's curve, #hex colours blend, dropdowns / switches / patch switch halfway.
  Ends exactly on the scene's values; your sliders move (you're loading the scene).
- **Auto-play**: every 1–16 bars → next / random scene (detected beats, or the test BPM when there's no music).
- **Crossfader A ⟷ B**: blends two scenes without touching your sliders; `Scenes · crossfade` is a mod target
  (routes / LFOs / trigger bursts can drive the morph). Off = exactly your own settings.

## 2b. Modulation (mod matrix — Audio menu → Modulation)
- **Routes**: source (lows / mids / highs / level / pitch / beat) → target (**any numeric slider in any module**,
  listed as "Module · control (sub-folder)", found automatically from the panel — 122 at the time of writing).
- Per route: on, amount −1…1 (of the slider's full range, along the slider's own curve), threshold, curve
  (soft / linear / hard), smoothing (ms), live value readout, remove.
- **mod amount** (master 0–2×), **add starter routes**, **remove all routes**.
- Non-destructive: value = your slider value + amount × range × shaped signal (clamped); several routes add up.
  Your settings never change; the renderer, the oscillator links and Export use a modulated copy.
- **LFOs** (Audio menu → LFOs): 4 LFOs, also route sources ("LFO 1…4"). Shape (sine, triangle, saw up/down, square,
  random steps, smooth random), sync free (rate 0.01–20 Hz) or beat (4 bars … 1/16, from detected BPM, test BPM
  when silent, re-locks on each beat), phase, width (square), bipolar (−1…+1 = swings both ways), live scope.
  LFOs follow the picture clock: pause freezes them, and MP4/GIF exports include their motion frame by frame.
- **Triggers** (Audio menu → Triggers): when = beat (every 1/2/4/8/16 beats) or "rises above" (any source + level,
  re-arms below it), chance 0–100 %. Action = next / previous / random (any dropdown, 36 found) · toggle (any on/off
  switch incl. a module's own "on", 25 found) · burst (any slider: amount −1…1, falls back over `length` ms).
  Live readout ("fired 12× · now: star"), starter triggers, remove / remove all. Non-destructive: your own change wins.
- Patch diagram: ♪ = moved by sound, ∿ = moved by an LFO, ⚡ = touched by a trigger.

## 3. Audio reactivity (Audio menu, bottom of the panel)
- Input: **off / microphone / audio file / test signal / video sound (Media A)**. Video sound = the sound of the MP4
  clip on show in Media A, from the same player as the picture (play / freeze / speed / cue in Media A move it too). Load button or drag & drop a file onto the window
  (mp3, wav, m4a, aac, ogg, flac; it stays on this computer). Play/pause and volume (+ mute speakers) for files and the
  test signal. Audio files also get a **time bar** (click / drag to jump, shows where / how long) and a
  **loop: on / off** button. The mic is analysed only, never played back. Test signal = kick / hats / sweep at an adjustable BPM.
- Analysis (about 60× per second, own clock): **lows / mids / highs** (crossovers 40–1000 Hz and 1–12 kHz),
  level in **dB**, **dominant frequency** (Hz), **beat** + BPM estimate.
- **Auto-range** (on by default, Audio → Bands): each band (+ level) learns the music's recent quiet point and
  peak (adapt time 1–15 s, default 4 s) and swings 0–1 between them, so quiet and loud music both move things
  fully. Off = fixed −60…0 dB scale. **Sensitivity** (top of Audio, ×0.25–×4) boosts all bands at once.
  **Punch** (0–1, default 0.5) sinks the quiet parts towards 0 while full hits stay at 1, so the picture pulses.
- Each band (+ level) has gain, attack, release, so motion feels smooth, not jittery. Beat has a sensitivity control.
- Live meters: mini spectrum with crossover lines + pitch marker, LOWS/MIDS/HIGHS/LEVEL bars, pitch, beat light, BPM.
- Output: one shared `signals` object (lows, mids, highs, level, pitch, beat = 0–1), read by the mod matrix (Phase 2 · 2).
- Example behaviours (Phase 2 · 2–5): lows → shape size/break, highs → pixelation/glitch, beat → shape swap,
  level → Keyer threshold, pitch → hue.

## 4. Typography
A toggleable **Typography** module in the rack (`src/modules/typography/`), patchable like any other module:
text over (or mixed with) everything above it, tappable by the Keyer / Encoder, every control a mod / trigger / scene target.
- **Text & fonts**: live multi-line text; font picker with a curated built-in library (bundled, works offline),
  **upload** .ttf / .otf / .woff / .woff2 (button or drag & drop, kept on this computer like media), and a
  **system font** button (browser Local Font Access where available; otherwise type a family name, with a clear
  message and a fallback font). Variable fonts are supported.
- **Styling**: size (frame fraction), tracking, leading, alignment, position, rotation, Regular / Bold, Italic,
  Fill / Outline (outline width), fill + outline colours, mix mode.
- **Rendering**: text is drawn at the size being rendered (preview or export), so letters stay sharp up to 4K / A-size print.
- **Clean Motion mode** (letterforms stay crisp): scale pulse, bounce, sway, tracking breathe — moved by audio
  routes ("add suggested sound routes": lows → scale, beat → bounce, mids → sway, highs → tracking) — and paths:
  straight, wave, orbit, or **follow Oscillator A** (or any tap), with path speed.
- **Break mode** (Tasks 2–3): mode clean / break; **Pixel shatter** (square pieces jump, vanish or turn to solid pixels; direction both / sideways / up–down) and **Scanline shatter** (thin rows slide sideways, with cut gaps) — amount, piece size, scatter, dropout, pixelate, gaps, jitter, pattern 1–8 (beat re-rolls), "add suggested break routes + beat trigger" (Task 2 ✓); **Video displacement** (picture = Media A or any tap above; warp — red / green or brightness as a displacement map, blocky with pixelate — and / or mask with threshold + invert) and **Slice / RGB fracture** (bands that jump or vanish, each broken band with its own RGB split); **RGB split** slider in every break style (Task 3 ✓); Video displacement (warped or masked by Media A /
  upstream taps), Sound slice / RGB fracture; louder / higher = more breakup; beat triggers switch styles.
  "Stairs on glyphs" = patch the Stairs module after Typography.
- Text can also be a modulation *source* (its mask drives other modules) (Task 4).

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
  — video settings: duration, fps, size 100/50/25 %, **MP4 video quality** (standard QP 22 / high QP 16 /
  maximum QP 10; fallback bitrate where fixed quality isn't available, e.g. Safari: 40 / 80 Mbps at 4K 30 fps);
  a **video file** line shows the real size before exporting (too big for H.264, e.g. A4 at 1200 dpi → the
  largest size that works, with a note; dpi doesn't change the video size of screen formats); progress + cancel
- MP4 clips in Media A export frame-exact: the clip starts at its *start* point on frame 1 and every exported frame
  shows the clip frame for its exact moment (speed incl. modulation, loop / hold). Stills use the frame on screen.
- **Audio-synced video** (MP4 / GIF): "sync to audio" follows the audio file — or, with source *video sound*, the MP4 clip
  in Media A, whose picture is then locked to its soundtrack (frame i = clip time from + i/fps) — frame by frame
  (offline analysis, any length, range from / to in seconds); MP4 can include that part of the track as an AAC
  soundtrack. Routes, triggers, beat-synced LFOs and scene auto-play/morphs all follow the track.
- Video: real-time recording (WebM) still to do
- Seamless loop option

## 6. Presets & collaboration
- **Projects** (Project folder, top of the panel): **Save (⌘S) / Save as… / Open project… (⌘O)**, or drop a
  `.fsynth` file on the window. A project = a zip with `project.json` (the whole state: every module, patch, routes,
  LFOs, triggers, scenes, format, export, audio settings) + optionally the media (Media A / B sets, uploaded fonts,
  the audio file) so it opens complete anywhere; without media it's a few KB and opening lists the files to load again.
  Chrome / Edge: real Save-as window, Save writes over the same file. Safari / Firefox: Save downloads a fresh copy.
  "● unsaved changes" status + a warning when closing the tab. Older files open with defaults for anything missing.
- Shareable links (later)
- Hosted online so a colleague opens the same URL
- Phase 2 (optional): live shared session

## 7. Festival layer
- Locked brand palette + fonts preset
- Format templates for posters, socials, screens
