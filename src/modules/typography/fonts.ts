// Font library: built-in fonts (bundled free OFL fonts, work offline), uploaded font files (kept on this
// computer, like media — only the family name goes into the state), and system fonts (installed on this computer).

import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/inter/wght-italic.css';
import '@fontsource-variable/space-grotesk/wght.css';
import '@fontsource-variable/syne/wght.css';
import '@fontsource-variable/unbounded/wght.css';
import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import '@fontsource-variable/jetbrains-mono/wght-italic.css';
import '@fontsource/bebas-neue/latin.css';
import '@fontsource/bebas-neue/latin-ext.css';

export type FontKind = 'built-in' | 'uploaded' | 'system';
export interface FontEntry {
  label: string;
  family: string;
  kind: FontKind;
}

export const BUILT_IN: FontEntry[] = [
  ['Inter', 'Inter Variable'],
  ['Space Grotesk', 'Space Grotesk Variable'],
  ['Syne', 'Syne Variable'],
  ['Unbounded', 'Unbounded Variable'],
  ['Bricolage Grotesque', 'Bricolage Grotesque Variable'],
  ['Fraunces (serif)', 'Fraunces Variable'],
  ['Bebas Neue', 'Bebas Neue'],
  ['JetBrains Mono', 'JetBrains Mono Variable'],
].map(([label, family]) => ({ label, family, kind: 'built-in' as const }));

export const FONT_ACCEPT = '.ttf,.otf,.woff,.woff2';
export const isFontFile = (f: File) => /\.(ttf|otf|woff2?)$/i.test(f.name);

const extra: FontEntry[] = [];
let version = 0; // goes up whenever a font finishes loading → the text is redrawn
document.fonts.addEventListener('loadingdone', () => version++);

/** Uploaded font files by family (kept so a project can save them). */
const uploadedFiles = new Map<string, File>();

export const fonts = {
  get version() {
    return version;
  },
  list(): FontEntry[] {
    return [...BUILT_IN, ...extra];
  },
  find(family: string): FontEntry | undefined {
    return this.list().find((f) => f.family === family);
  },

  /** Dropdown options. A font the state names but this computer doesn't have still shows (marked). */
  options(current: string): Record<string, string> {
    const o: Record<string, string> = {};
    for (const f of this.list()) o[f.kind === 'built-in' ? f.label : `${f.label} (${f.kind})`] = f.family;
    if (current && !this.find(current)) o[`${current} (not loaded)`] = current;
    return o;
  },

  /** CSS font string for Canvas 2D. Falls back to a plain sans-serif if the family is missing. */
  css(family: string, bold: boolean, italic: boolean, px: number): string {
    return `${italic ? 'italic ' : ''}${bold ? 700 : 400} ${px}px "${family}", sans-serif`;
  },

  /** Load the font (all the letters in `text`). Resolves when it's ready (or failed → fallback). */
  async ensure(family: string, bold: boolean, italic: boolean, text: string): Promise<void> {
    try {
      await document.fonts.load(this.css(family, bold, italic, 32), text || 'A');
    } catch {
      /* fallback font is used */
    }
    version++; // redraw with what's there now (the 'loadingdone' event can come after this)
  },

  /** Load all built-in fonts up front, so switching fonts (e.g. on every beat) is instant. */
  preload(): Promise<void> {
    const jobs = BUILT_IN.flatMap((f) => [false, true].map((it) => this.ensure(f.family, true, it, 'AaÄä')));
    return Promise.all(jobs).then(() => undefined);
  },

  /** Uploaded font files (for saving a project), one per family. */
  uploadedFiles(): File[] {
    return [...uploadedFiles.values()];
  },

  /** Add font files. Returns the new family names (and messages for files that failed). */
  async upload(files: File[]): Promise<{ families: string[]; problems: string[] }> {
    const families: string[] = [];
    const problems: string[] = [];
    for (const f of files) {
      if (!isFontFile(f)) {
        problems.push(`“${f.name}” isn't a .ttf / .otf / .woff / .woff2`);
        continue;
      }
      const family = f.name.replace(/\.[^.]+$/, '').replace(/["\\]/g, '');
      try {
        const face = new FontFace(family, await f.arrayBuffer());
        await face.load();
        document.fonts.add(face);
        if (!this.find(family)) extra.push({ label: family, family, kind: 'uploaded' });
        uploadedFiles.set(family, f);
        families.push(family);
        version++;
      } catch {
        problems.push(`could not read “${f.name}” as a font`);
      }
    }
    return { families, problems };
  },

  /** Can this browser list installed fonts? (Chrome / Edge: Local Font Access.) */
  canListSystem(): boolean {
    return 'queryLocalFonts' in window;
  },

  /** Families installed on this computer (asks permission once). */
  async listSystem(): Promise<string[]> {
    const q = (window as unknown as { queryLocalFonts?: () => Promise<{ family: string }[]> }).queryLocalFonts;
    if (!q) return [];
    const all = await q.call(window);
    return [...new Set(all.map((f) => f.family))].sort((a, b) => a.localeCompare(b));
  },

  /** Use an installed font by its family name. */
  addSystem(family: string): void {
    const name = family.trim().replace(/["\\]/g, '');
    if (name && !this.find(name)) extra.push({ label: name, family: name, kind: 'system' });
  },

  /** One line for the panel: what this font is, or why the fallback is showing. */
  describe(family: string): string {
    const f = this.find(family);
    if (!f) return `“${family}” isn't loaded on this computer — a fallback font is shown. Upload it again or pick another.`;
    if (f.kind === 'uploaded') return `${f.label} · uploaded (stays on this computer; packed into project files with "include media files")`;
    if (f.kind === 'system') return `${f.label} · system font (only works where it's installed)`;
    return `${f.label} · built-in`;
  },
};
