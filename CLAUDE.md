# CLAUDE.md — Visual Synth (working name)

You are the lead developer on a **web-based video synthesizer** inspired by the LZX Dual Vision
(analog modular video synth). Built by Sotiris (graphic design student, first vibe-coding project).
It will be used to create the **visual identity for a festival**: stills, loops and video.

## Read first
- `docs/SPEC.md` — what the program is, all modules and features
- `docs/ROADMAP.md` — phases and the task checklist (current task = first unchecked box)
- `docs/DECISIONS.md` — decisions already made; don't reverse them without asking
- `docs/reference/` — Dual Vision manual / screenshots / notes (ground truth for how modules behave)

## Tech stack (fixed)
- Vite + TypeScript, no heavy framework for the engine
- WebGL2 + GLSL fragment shaders for ALL video processing (no per-pixel JS)
- Web Audio API (AnalyserNode) for sound analysis
- Tweakpane (or lil-gui) for controls
- One central `state` object (plain JSON) holds every parameter → presets, sharing, undo
- Deploy: Vercel or Netlify, from GitHub

## Architecture rules
- Each video module = one folder in `src/modules/<name>/` with `shader.glsl`, `module.ts`, `params.ts`
- Modules are chained as render passes (framebuffers), like patching cables
- Anything that moves a parameter (oscillator, LFO, audio band, typography) is a **modulation source**
  and goes through the mod matrix in `src/mod/`. Never hard-wire audio into a module.
- Resolution is independent of screen size: preview at screen res, export at up to 4K+
- Keep files small (< 300 lines). Split when bigger.

## How we work
1. Before coding a feature: use plan mode, write the plan, wait for "go".
2. One task per session. When done: run `npm run build`, fix errors, tick the box in ROADMAP.md,
   add any decision to DECISIONS.md, suggest a git commit message.
3. Explain changes in plain language — the user is a designer, not a developer.
4. Code arriving from Google AI Studio lands in `prototypes/<name>/`. Treat it as a reference:
   port the idea into our architecture, don't paste it in as-is.
5. Never delete working features to make a new one work. Ask first.
