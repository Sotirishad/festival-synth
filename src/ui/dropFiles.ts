// Drag & drop files anywhere on the window. Each part of the app registers what it accepts
// (audio → Audio menu, images → Media A); anything else gets a short message instead.

interface DropTarget {
  accepts(f: File): boolean;
  /** All dropped files this target accepts; `add` = Shift was held (add instead of replace). */
  use(files: File[], add: boolean): void;
}

const targets = new Map<string, DropTarget>();
let installed = false;
let toastEl: HTMLDivElement | null = null;
let toastTimer = 0;

/** Small message at the bottom of the window that fades after a few seconds. */
export function toast(text: string) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    Object.assign(toastEl.style, {
      position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)', zIndex: '1000',
      background: 'rgba(20,20,24,0.92)', color: '#eee', padding: '8px 14px', borderRadius: '6px',
      font: '12px ui-monospace, Menlo, monospace', pointerEvents: 'none', transition: 'opacity 0.3s', maxWidth: '80vw',
    });
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = text;
  toastEl.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl && (toastEl.style.opacity = '0'), 4000);
}

/** Register (or replace, by name — the panel can be rebuilt) a kind of file the window accepts. */
export function registerDrop(name: string, target: DropTarget) {
  targets.set(name, target);
  if (installed) return;
  installed = true;
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    const files = [...(e.dataTransfer?.files ?? [])];
    if (!files.length) return;
    // Each file goes to the first target that accepts it; each target gets its files in one go.
    const byTarget = new Map<DropTarget, File[]>();
    for (const f of files) {
      const t = [...targets.values()].find((x) => x.accepts(f));
      if (t) byTarget.set(t, [...(byTarget.get(t) ?? []), f]);
    }
    for (const [t, fs] of byTarget) t.use(fs, e.shiftKey);
    if (!byTarget.size) {
      toast(`Can't use “${files[0].name}”. Drop an image (JPEG, PNG, SVG), an MP4 video or an audio file (mp3, wav, m4a, aac, ogg, flac).`);
    }
  });
}
