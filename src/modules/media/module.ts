// Media module: your own picture (JPEG / PNG / SVG) or clip (MP4) as a source in the rack.
// It patches, taps, modulates and exports like every other module.

import type { FolderApi } from 'tweakpane';
import { bindTexture, createProgram, drawFullscreen, includeGlsl } from '../../gl/context';
import type { VideoModule } from '../../engine/types';
import { addCurvedSlider } from '../../ui/curvedSlider';
import { registerDrop, toast } from '../../ui/dropFiles';
import { addMixControls, MIX_MODE_INDEX } from '../common/mix';
import mixLib from '../common/mix.glsl?raw';
import { OUTSIDE_INDEX, mediaBox, type MediaParams } from './params';
import { MEDIA_ACCEPT, mediaKind, type MediaSource } from './source';
import { CUES } from './video';
import shaderSrc from './shader.glsl?raw';

const UNIFORMS = [
  'uIn', 'uTex', 'uHasTex', 'uAspect', 'uBox', 'uPos', 'uScale', 'uAngle', 'uMirror', 'uOutside',
  'uBrightness', 'uContrast', 'uSat', 'uHue', 'uMono', 'uInvert', 'uUseAlpha', 'uLevel', 'uMixMode', 'uMixAmount',
] as const;

export function createMedia(
  gl: WebGL2RenderingContext,
  id: string,
  label: string,
  source: MediaSource,
): VideoModule<MediaParams> & { loadFile(f: File): Promise<void> } {
  const program = createProgram(gl, includeGlsl(shaderSrc, { mix: mixLib }));
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  let spinAngle = 0; // degrees; own clock, freezes while paused

  // The latest panel's settings + folder (the panel can be rebuilt).
  let ui: { p: MediaParams; folder: FolderApi } | null = null;
  let showVideoUi = () => {};

  /** Load a picture; switches the module on when it worked. */
  async function loadFile(f: File) {
    await source.load(f);
    if (source.texture && ui && mediaKind(f)) {
      ui.p.enabled = true;
      ui.folder.refresh();
    }
    showVideoUi();
    if (!mediaKind(f)) toast(source.status);
  }

  registerDrop(id, { accepts: (f) => mediaKind(f) !== null, use: (f) => void loadFile(f) });

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = MEDIA_ACCEPT;
  fileInput.onchange = () => {
    const f = fileInput.files?.[0];
    if (f) void loadFile(f);
    fileInput.value = '';
  };

  return {
    id,
    label,
    inputs: ['in'],
    loadFile,
    render(gl, ctx, p, inputs) {
      spinAngle = (spinAngle + ctx.dt * p.spin) % 360;
      const frameAspect = ctx.width / ctx.height;
      const box = mediaBox(p.fit, source.aspect, frameAspect);
      // SVG: keep the drawing about as sharp as the picture appears on screen.
      source.want(Math.max(box[0], box[1]) * ctx.height * p.scale);

      gl.useProgram(program);
      bindTexture(gl, 0, inputs.in, u.uIn);
      bindTexture(gl, 1, source.texture ?? inputs.black, u.uTex);
      gl.uniform1i(u.uHasTex, source.texture ? 1 : 0);
      gl.uniform1f(u.uAspect, frameAspect);
      gl.uniform2f(u.uBox, box[0], box[1]);
      gl.uniform2f(u.uPos, p.x, p.y);
      gl.uniform1f(u.uScale, Math.max(1e-4, p.scale));
      gl.uniform1f(u.uAngle, ((p.rotation + spinAngle) * Math.PI) / 180);
      gl.uniform2f(u.uMirror, p.mirrorH ? -1 : 1, p.mirrorV ? -1 : 1);
      gl.uniform1i(u.uOutside, OUTSIDE_INDEX[p.outside]);
      gl.uniform1f(u.uBrightness, p.brightness);
      gl.uniform1f(u.uContrast, p.contrast);
      gl.uniform1f(u.uSat, p.saturation);
      gl.uniform1f(u.uHue, (p.hue * Math.PI) / 180);
      gl.uniform1f(u.uMono, p.mono ? 1 : 0);
      gl.uniform1f(u.uInvert, p.invert ? 1 : 0);
      gl.uniform1f(u.uUseAlpha, p.useAlpha ? 1 : 0);
      gl.uniform1f(u.uLevel, p.level);
      gl.uniform1i(u.uMixMode, MIX_MODE_INDEX[p.mixMode]);
      gl.uniform1f(u.uMixAmount, p.mixAmount);
      drawFullscreen(gl);
    },
    addControls(folder, p) {
      ui = { p, folder };
      const info = { get file() { return source.status; } };
      folder.addBinding(info, 'file', { label: 'file', readonly: true, multiline: true, rows: 2, interval: 500 });
      folder.addButton({ title: 'load image / video…' }).on('click', () => fileInput.click());
      folder.addButton({ title: 'clear' }).on('click', () => {
        source.clear();
        showVideo();
      });

      folder.addBinding(p, 'fit', {
        options: { 'fit (whole picture)': 'fit', 'fill (crop)': 'fill', stretch: 'stretch', 'fit width': 'width', 'fit height': 'height' },
      });
      folder.addBinding(p, 'outside', {
        options: { black: 'black', repeat: 'repeat', 'mirror repeat': 'mirror', 'transparent (shows incoming)': 'transparent' },
      });

      const t = folder.addFolder({ title: 'Transform' });
      t.addBinding(p, 'x', { min: -1, max: 1 });
      t.addBinding(p, 'y', { min: -1, max: 1 });
      addCurvedSlider(t, p, 'scale', { curve: 'log', min: 0.05, max: 20 });
      t.addBinding(p, 'rotation', { min: -180, max: 180 });
      addCurvedSlider(t, p, 'spin', { curve: 'signed', max: 720 });
      t.addBinding(p, 'mirrorH', { label: 'mirror H' });
      t.addBinding(p, 'mirrorV', { label: 'mirror V' });

      const c = folder.addFolder({ title: 'Colour' });
      c.addBinding(p, 'brightness', { min: -1, max: 1 });
      c.addBinding(p, 'contrast', { min: 0, max: 4 });
      c.addBinding(p, 'saturation', { min: 0, max: 4 });
      c.addBinding(p, 'hue', { min: -180, max: 180 });
      c.addBinding(p, 'mono', { label: 'black & white' });
      c.addBinding(p, 'invert');
      c.addBinding(p, 'useAlpha', { label: 'use transparency' });
      c.addBinding(p, 'level', { min: 0, max: 8 });

      // Video: only shown while an MP4 clip is loaded.
      const v = folder.addFolder({ title: 'Video' });
      const pos = {
        get position() {
          const c = source.clip;
          if (!c) return '';
          const s = Math.min(p.clipStart, p.clipEnd) * c.duration, e = Math.max(p.clipStart, p.clipEnd) * c.duration;
          return `${c.position.toFixed(1)} / ${c.duration.toFixed(1)} s · ${s.toFixed(1)}–${e.toFixed(1)}`;
        },
      };
      v.addBinding(pos, 'position', { readonly: true, interval: 200 });
      v.addBinding(p, 'play');
      addCurvedSlider(v, p, 'speed', { curve: 'log', min: 1 / 16, max: 16 });
      v.addBinding(p, 'loop');
      v.addBinding(p, 'clipStart', { label: 'start', min: 0, max: 1 });
      v.addBinding(p, 'clipEnd', { label: 'end', min: 0, max: 1 });
      v.addBinding(p, 'cue', {
        label: 'cue (jump)',
        options: Object.fromEntries(Array.from({ length: CUES }, (_, i) => [String(i + 1), i + 1])),
      });
      v.addButton({ title: 'restart' }).on('click', () => source.clip?.restart(p));
      const showVideo = () => (v.hidden = !source.clip);
      showVideo();
      showVideoUi = showVideo;

      addMixControls(folder, p);
    },
  };
}
