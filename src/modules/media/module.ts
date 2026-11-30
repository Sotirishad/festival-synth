// Media module: your own pictures (JPEG / PNG / SVG) and clips (MP4) as a source in the rack —
// a set of up to 16 files, with `item` choosing the one on show.
// It patches, taps, modulates and exports like every other module.

import type { FolderApi } from 'tweakpane';
import { bindTexture, createProgram, drawFullscreen, includeGlsl } from '../../gl/context';
import type { VideoModule } from '../../engine/types';
import { addCurvedSlider } from '../../ui/curvedSlider';
import { toast } from '../../ui/dropFiles';
import { addMixControls, MIX_MODE_INDEX } from '../common/mix';
import mixLib from '../common/mix.glsl?raw';
import { OUTSIDE_INDEX, mediaBox, type MediaParams } from './params';
import { MEDIA_ACCEPT, type MediaSource } from './source';
import { addVideoControls } from './videoControls';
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
  /** Rebuild the panel (the item dropdown lists exactly the files in the set). */
  rebuild: () => void,
): VideoModule<MediaParams> & { loadFiles(files: File[], add: boolean): Promise<string>; isOpen(): boolean } {
  const program = createProgram(gl, includeGlsl(shaderSrc, { mix: mixLib }));
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  let spinAngle = 0; // degrees; own clock, freezes while paused

  // The latest panel's settings + folder (the panel can be rebuilt).
  let ui: { p: MediaParams; folder: FolderApi } | null = null;

  /** Load files (replace the set or add to it); switches the module on when something loaded. */
  async function loadFiles(files: File[], add: boolean): Promise<string> {
    const before = source.count;
    const msg = await source.load(files, add);
    if (ui) {
      if (source.count && (!add || !before)) ui.p.item = 1; // a new set starts at its first file
      if (source.count) ui.p.enabled = true;
      ui.folder.refresh();
    }
    if (source.count !== before || !add) rebuild();
    return msg;
  }

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.multiple = true;
  fileInput.accept = MEDIA_ACCEPT;
  let addMode = false;
  fileInput.onchange = () => {
    const files = [...(fileInput.files ?? [])];
    if (files.length) void loadFiles(files, addMode).then((m) => toast(`${label}: ${m}`));
    fileInput.value = '';
  };
  const pick = (add: boolean) => {
    addMode = add;
    fileInput.click();
  };

  return {
    id,
    label,
    inputs: ['in'],
    loadFiles,
    isOpen: () => !!ui?.folder.expanded,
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
      folder.addButton({ title: 'load… (one or several files)' }).on('click', () => pick(false));
      folder.addButton({ title: 'add to set…' }).on('click', () => pick(true));
      // Which file of the set is on show — a dropdown, so triggers can step it (next / random on the beat).
      const names = source.names;
      folder.addBinding(p, 'item', {
        options: names.length
          ? Object.fromEntries(names.map((n, i) => [`${i + 1} · ${n.length > 18 ? n.slice(0, 17) + '…' : n}`, i + 1]))
          : { '— (empty)': 1 },
      });
      folder.addButton({ title: 'remove item' }).on('click', () => {
        source.removeActive();
        rebuild();
      });
      folder.addButton({ title: 'clear set' }).on('click', () => {
        source.clear();
        rebuild();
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

      const showVideo = addVideoControls(folder, p, source);
      // The Video folder follows the item on show (which triggers can change at any time).
      const timer = setInterval(() => (folder.element.isConnected ? showVideo() : clearInterval(timer)), 300);

      addMixControls(folder, p);
    },
  };
}
