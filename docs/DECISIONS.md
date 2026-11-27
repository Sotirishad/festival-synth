# DECISIONS — append, don't rewrite

- 2026-11-27: Web app, Vite + TypeScript + WebGL2/GLSL. Reason: GPU speed + high-res export.
- 2026-11-27: GitHub repo is the single source of truth. AI Studio is for prototypes only.
- 2026-11-27: All reactivity goes through one mod matrix (audio = just another source).
- 2026-11-27: Tweakpane v4 for controls (plus `@tweakpane/core` dev dependency for TypeScript types). It binds directly to the central `state` object.
- 2026-11-27: Shaders are written as `.glsl` files and imported with Vite's `?raw`. Every pass draws one full-screen triangle (shared vertex shader in `src/gl/context.ts`).
- 2026-11-27: Preview resolution = screen size × devicePixelRatio × `output.renderScale`. Export resolution will be separate (Phase 4).
- 2026-11-27: `src/gl/testPattern.glsl` is a temporary placeholder; remove it once Oscillator A exists.
