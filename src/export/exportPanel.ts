// "Export" folder: file type, quality, video settings, Export / Cancel buttons and progress.

import type { Pane } from 'tweakpane';
import type { Exporter } from './exporter';
import { addResetButton } from '../ui/resetButton';
import { exportDefaults, isVideo, type ExportSettings } from './settings';

export function addExportFolder(pane: Pane, s: ExportSettings, exporter: Exporter): void {
  const folder = pane.addFolder({ title: 'Export' });

  folder.addBinding(s, 'type', {
    label: 'file type',
    options: { 'PNG (lossless)': 'png', 'JPEG': 'jpeg', 'PDF (print)': 'pdf', 'MP4 video': 'mp4', 'GIF animation': 'gif' },
  });
  const quality = folder.addBinding(s, 'quality', { min: 0.5, max: 1, step: 0.01 });
  const duration = folder.addBinding(s, 'duration', { label: 'duration (s)', min: 1, max: 120, step: 0.5 });
  const fpsOptions = { '12': 12, '15': 15, '24': 24, '25': 25, '30': 30, '50': 50, '60': 60 };
  const mp4Fps = folder.addBinding(s, 'mp4Fps', { label: 'fps', options: fpsOptions });
  const mp4Quality = folder.addBinding(s, 'mp4Quality', {
    label: 'video quality',
    options: { 'standard (smaller file)': 'standard', 'high': 'high', 'maximum (big file)': 'max' },
  });
  const gifFps = folder.addBinding(s, 'gifFps', { label: 'fps', options: fpsOptions });
  const sizeOptions = { '100 %': 1, '50 %': 0.5, '25 %': 0.25 };
  const mp4Scale = folder.addBinding(s, 'mp4Scale', { label: 'video size', options: sizeOptions });
  const gifScale = folder.addBinding(s, 'gifScale', { label: 'video size', options: sizeOptions });
  const colours = folder.addBinding(s, 'gifColours', { label: 'colours', min: 2, max: 256, step: 1 });
  const sizeLine = folder.addBinding(exporter, 'videoSize', { label: 'video file', readonly: true, multiline: true, rows: 2, interval: 500 });

  // Audio-synced video: follow the audio file, or the clip's own sound (Audio → source: video sound).
  const sync = folder.addBinding(s, 'audioSync', { label: 'sync to audio' });
  const fileInfo = {
    get value() {
      const name = exporter.audioFileName;
      if (!name) return 'none — Audio → source: audio file, or video sound (MP4 in Media A)';
      return /\.mp4$/i.test(name) ? `${name} (video sound — the clip is locked to it)` : name;
    },
  };
  const fileLine = folder.addBinding(fileInfo, 'value', { label: 'audio', readonly: true, multiline: true, rows: 2, interval: 500 });
  const from = folder.addBinding(s, 'syncFrom', { label: 'from (s)', min: 0, max: 3600, step: 0.1 });
  const to = folder.addBinding(s, 'syncTo', { label: 'to (s, 0 = end)', min: 0, max: 3600, step: 0.1 });
  const sound = folder.addBinding(s, 'withSoundtrack', { label: 'include soundtrack' });

  const exportBtn = folder.addButton({ title: 'Export' });
  const cancelBtn = folder.addButton({ title: 'Cancel' });
  folder.addBinding(exporter, 'status', { label: 'progress', readonly: true, multiline: true, rows: 2, interval: 200 });

  const update = () => {
    const video = isVideo(s.type);
    quality.hidden = !(s.type === 'jpeg' || s.type === 'pdf');
    const synced = video && s.audioSync;
    duration.hidden = !video || synced;
    sync.hidden = !video;
    fileLine.hidden = from.hidden = to.hidden = !synced;
    sound.hidden = !synced || s.type !== 'mp4';
    mp4Fps.hidden = mp4Scale.hidden = mp4Quality.hidden = s.type !== 'mp4';
    sizeLine.hidden = !video;
    gifFps.hidden = gifScale.hidden = colours.hidden = s.type !== 'gif';
    exportBtn.disabled = exporter.busy;
    cancelBtn.hidden = !exporter.busy;
  };
  update();
  folder.on('change', update);

  exportBtn.on('click', async () => {
    const run = exporter.run();
    update();
    await run;
    update();
  });
  cancelBtn.on('click', () => exporter.cancel());

  addResetButton(folder, s, exportDefaults, { after: update });
}
