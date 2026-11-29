// The contract every video module follows — like the standard jack size on a modular synth.

import type { FolderApi } from 'tweakpane';

/** Info about the frame being drawn. width/height = render size, NOT screen size. */
export interface FrameContext {
  /** Seconds since start (stops while paused). */
  time: number;
  /** Seconds since last frame (0 while paused). */
  dt: number;
  width: number;
  height: number;
}

/** Every module's params live in state.modules[id] and have an on/off switch. */
export interface ModuleParams {
  enabled: boolean;
}

/** Images plugged into a module's inputs, by input name (e.g. 'in'). */
export type ModuleInputs = Record<string, WebGLTexture>;

export interface VideoModule<P extends ModuleParams = ModuleParams> {
  /** Must match its key in state.modules and in state.patch.order. */
  id: string;
  label: string;
  /** Names of the input jacks. Empty for generators (e.g. oscillators). */
  inputs: string[];
  /** Draw into the currently bound framebuffer (the chain sets it up). */
  render(gl: WebGL2RenderingContext, ctx: FrameContext, params: P, inputs: ModuleInputs): void;
  /** Add this module's sliders to its panel folder. */
  addControls(folder: FolderApi, params: P): void;
}
