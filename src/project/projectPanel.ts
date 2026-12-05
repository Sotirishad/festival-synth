// "Project" folder (top of the panel): save / open the whole project as one .fsynth file.

import type { Pane } from 'tweakpane';
import type { Project } from './project';

const SAVE_KEYS = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘S' : 'Ctrl+S';

export function addProjectFolder(pane: Pane, project: Project): void {
  const f = pane.addFolder({ title: 'Project', expanded: false });
  f.addBinding(project, 'status', { label: 'file', readonly: true, multiline: true, rows: 2, interval: 500 });
  f.addButton({ title: `Save (${SAVE_KEYS})` }).on('click', () => void project.save());
  f.addButton({ title: 'Save as…' }).on('click', () => void project.saveAs());
  f.addButton({ title: 'Open project…' }).on('click', () => void project.open());
  f.addBinding(project, 'includeMedia', { label: 'include media files' });
  const help = {
    get value() {
      return project.includeMedia
        ? 'pictures, clips, fonts and audio go inside the file: it opens complete on any computer'
        : 'only the settings are saved (small file): media files have to be loaded again after opening';
    },
  };
  f.addBinding(help, 'value', { label: '', readonly: true, multiline: true, rows: 2, interval: 500 });
}
