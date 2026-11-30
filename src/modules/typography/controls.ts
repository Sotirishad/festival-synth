// Typography panel: text box, font picker (built-in / upload / system), Style, Motion, Path and Mix.

import type { FolderApi } from 'tweakpane';
import { addCurvedSlider } from '../../ui/curvedSlider';
import { toast } from '../../ui/dropFiles';
import { addMixControls } from '../common/mix';
import { tapOptions, type TapId } from '../common/taps';
import { addBreakControls } from './breakControls';
import { FONT_ACCEPT, fonts } from './fonts';
import type { TypographyParams } from './params';

export interface TypographyHooks {
  /** Add the suggested sound routes (lows → scale, beat → bounce, mids → sway, highs → tracking). */
  addRoutes(): void;
  /** Break mode: level → amount, highs → scatter, lows → piece size, mids → RGB split + "every beat → random pattern". */
  addBreakRoutes(): void;
  /** Is this picture on and above Typography in the patch? */
  tapReady(id: TapId): boolean;
  /** Rebuild the panel (the font list changed). */
  rebuild(): void;
}

let systemFonts: string[] = []; // filled once the user lists them (Local Font Access)

/** Load font files (button or drag & drop) and switch to the first one. */
export async function useFontFiles(p: TypographyParams, files: File[], hooks: TypographyHooks): Promise<string> {
  const { families, problems } = await fonts.upload(files);
  if (families.length) {
    p.font = families[0];
    hooks.rebuild();
  }
  const ok = families.length ? `font${families.length > 1 ? 's' : ''} ${families.join(', ')}` : '';
  return [ok, ...problems].filter(Boolean).join(' · ') || 'nothing loaded';
}

function addTextBox(folder: FolderApi, p: TypographyParams) {
  const f = folder.addFolder({ title: 'Text' });
  const box = document.createElement('textarea');
  box.rows = 3;
  box.spellcheck = false;
  box.value = p.text;
  box.placeholder = 'type here (Enter = new line)';
  Object.assign(box.style, {
    display: 'block', boxSizing: 'border-box', width: 'calc(100% - 8px)', margin: '4px', padding: '4px 6px',
    resize: 'vertical', font: '12px/1.3 ui-monospace, Menlo, monospace', color: 'var(--in-fg, #ddd)',
    background: 'var(--in-bg, #2a2b30)', border: 'none', borderRadius: '2px',
  });
  box.addEventListener('input', () => (p.text = box.value));
  const content = f.element.querySelector('.tp-fldv_c') ?? f.element;
  content.prepend(box);
  // Scenes / triggers can change the text too: keep the box in step while you're not typing in it.
  const timer = setInterval(() => {
    if (!box.isConnected) return clearInterval(timer);
    if (document.activeElement !== box && box.value !== p.text) box.value = p.text;
  }, 300);
}

function addFontPicker(folder: FolderApi, p: TypographyParams, hooks: TypographyHooks) {
  const f = folder.addFolder({ title: 'Font' });
  f.addBinding(p, 'font', { options: fonts.options(p.font) }).on('change', (e) => {
    void fonts.ensure(e.value, p.bold, p.italic, p.text);
  });
  const info = { about: '' };
  const refreshInfo = () => (info.about = fonts.describe(p.font));
  refreshInfo();
  f.addBinding(info, 'about', { readonly: true, multiline: true, rows: 2, label: '' });
  f.on('change', refreshInfo);

  const input = document.createElement('input');
  input.type = 'file';
  input.accept = FONT_ACCEPT;
  input.multiple = true;
  input.onchange = () => {
    const files = [...(input.files ?? [])];
    input.value = '';
    if (files.length) void useFontFiles(p, files, hooks).then((m) => toast(`Typography: ${m}`));
  };
  f.addButton({ title: 'upload font file…' }).on('click', () => input.click());

  f.addButton({ title: 'system fonts…' }).on('click', async () => {
    if (!fonts.canListSystem()) {
      toast("This browser can't list installed fonts (Chrome / Edge can) — type the font's name below instead.");
      return;
    }
    try {
      systemFonts = await fonts.listSystem();
      toast(`${systemFonts.length} installed fonts — pick one under "installed"`);
      hooks.rebuild();
    } catch {
      toast('Access to installed fonts was refused — type the font name below instead.');
    }
  });
  if (systemFonts.length) {
    const pick = { installed: '' };
    const opts: Record<string, string> = { '— pick an installed font —': '' };
    for (const fam of systemFonts) opts[fam] = fam;
    f.addBinding(pick, 'installed', { options: opts }).on('change', (e) => {
      if (!e.value) return;
      fonts.addSystem(e.value);
      p.font = e.value;
      hooks.rebuild();
    });
  }
  const typed = { name: '' };
  f.addBinding(typed, 'name', { label: 'or type name' }).on('change', (e) => {
    const name = e.value.trim();
    if (!name) return;
    fonts.addSystem(name);
    p.font = name;
    hooks.rebuild();
  });
}

export function addTypographyControls(folder: FolderApi, p: TypographyParams, hooks: TypographyHooks): void {
  addTextBox(folder, p);
  addFontPicker(folder, p, hooks);

  const s = folder.addFolder({ title: 'Style' });
  s.addBinding(p, 'size', { min: 0.01, max: 1 });
  s.addBinding(p, 'tracking', { min: -0.2, max: 1 });
  s.addBinding(p, 'leading', { min: 0.5, max: 3 });
  s.addBinding(p, 'align', { options: { left: 'left', centre: 'centre', right: 'right' } });
  s.addBinding(p, 'x', { min: -0.5, max: 0.5 });
  s.addBinding(p, 'y', { min: -0.5, max: 0.5 });
  s.addBinding(p, 'rotation', { min: -180, max: 180 });
  s.addBinding(p, 'bold');
  s.addBinding(p, 'italic');
  s.addBinding(p, 'style', { options: { fill: 'fill', outline: 'outline', 'fill + outline': 'both' } });
  const fill = s.addBinding(p, 'fill', { view: 'color' });
  const outColour = s.addBinding(p, 'outlineColour', { label: 'outline colour', view: 'color' });
  const outWidth = s.addBinding(p, 'outlineWidth', { label: 'outline width', min: 0.005, max: 0.2 });

  const m = folder.addFolder({ title: 'Motion' });
  m.addBinding(p, 'scale', { label: 'scale (pulse)', min: 0.1, max: 3 });
  m.addBinding(p, 'bounce', { min: 0, max: 1 });
  m.addBinding(p, 'sway', { min: -45, max: 45 });
  m.addButton({ title: 'add suggested sound routes' }).on('click', hooks.addRoutes);

  const pa = folder.addFolder({ title: 'Path' });
  pa.addBinding(p, 'path', { options: { straight: 'straight', wave: 'wave', orbit: 'orbit', 'follow a picture': 'follow' } });
  const follow = pa.addBinding(p, 'followSource', { label: 'follow', options: tapOptions(['typography']) });
  const amount = pa.addBinding(p, 'pathAmount', { label: 'height', min: 0, max: 0.5 });
  const size = pa.addBinding(p, 'pathSize', { label: 'length / radius', min: 0.05, max: 2 });
  const speed = addCurvedSlider(pa, p, 'pathSpeed', { curve: 'signed', max: 4, label: 'speed /s' });
  const tilt = pa.addBinding(p, 'pathTilt', { label: 'letters tilt' });

  addBreakControls(folder, p, hooks);
  addMixControls(folder, p);

  const update = () => {
    fill.hidden = p.style === 'outline';
    outColour.hidden = outWidth.hidden = p.style === 'fill';
    follow.hidden = p.path !== 'follow';
    amount.hidden = p.path !== 'wave' && p.path !== 'follow';
    size.hidden = speed.hidden = tilt.hidden = p.path !== 'wave' && p.path !== 'orbit';
  };
  update();
  folder.on('change', update);
}
