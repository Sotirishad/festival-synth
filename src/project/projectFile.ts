// The project file (.fsynth): a zip with project.json (every setting) and, optionally, the media files
// (Media A / B sets, uploaded fonts, the audio file) so it opens complete on any computer.

import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import type { AppState } from '../state/state';

export const PROJECT_EXT = '.fsynth';
export const PROJECT_VERSION = 1;

/** The files that belong to a project (not stored in the state itself). */
export interface ProjectMedia {
  mediaA: File[];
  mediaB: File[];
  fonts: File[];
  audio: File | null;
}

/** project.json */
export interface ProjectJson {
  app: 'festival-synth';
  version: number;
  saved: string;
  /** Media files packed inside the zip (false = only their names are listed). */
  mediaIncluded: boolean;
  /** File names per slot, in order (also when the files themselves aren't packed). */
  media: { mediaA: string[]; mediaB: string[]; fonts: string[]; audio: string | null };
  state: AppState;
}

export interface OpenedProject {
  json: ProjectJson;
  /** The packed files (empty lists if the project was saved without media). */
  media: ProjectMedia;
}

const names = (files: File[]) => files.map((f) => f.name);
const folder = (slot: string, i: number, name: string) => `media/${slot}/${String(i).padStart(2, '0')}-${name}`;

export async function packProject(state: AppState, media: ProjectMedia, includeMedia: boolean): Promise<Uint8Array> {
  const json: ProjectJson = {
    app: 'festival-synth',
    version: PROJECT_VERSION,
    saved: new Date().toISOString(),
    mediaIncluded: includeMedia,
    media: { mediaA: names(media.mediaA), mediaB: names(media.mediaB), fonts: names(media.fonts), audio: media.audio?.name ?? null },
    state,
  };
  const zip: Zippable = { 'project.json': [strToU8(JSON.stringify(json, null, 1)), { level: 6 }] };
  if (includeMedia) {
    // Pictures, clips and audio are compressed already: store them as they are (fast, same size).
    const add = async (slot: string, files: File[]) => {
      for (const [i, f] of files.entries()) zip[folder(slot, i, f.name)] = [new Uint8Array(await f.arrayBuffer()), { level: 0 }];
    };
    await add('mediaA', media.mediaA);
    await add('mediaB', media.mediaB);
    await add('fonts', media.fonts);
    if (media.audio) await add('audio', [media.audio]);
  }
  return zipSync(zip);
}

export async function unpackProject(file: Blob): Promise<OpenedProject> {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
  } catch {
    throw new Error('this is not a Festival Synth project file');
  }
  const raw = entries['project.json'];
  if (!raw) throw new Error('project.json is missing — not a Festival Synth project');
  const json = JSON.parse(strFromU8(raw)) as ProjectJson;
  if (json.app !== 'festival-synth' || typeof json.state !== 'object') throw new Error('not a Festival Synth project');
  if (json.version > PROJECT_VERSION) {
    console.warn(`Project saved by a newer version (${json.version}); opening what this version knows.`);
  }

  // Packed files, in their saved order, back as File objects (type from the name).
  const slot = (s: string) =>
    Object.keys(entries)
      .filter((k) => k.startsWith(`media/${s}/`) && !k.endsWith('/'))
      .sort()
      .map((k) => new File([entries[k] as Uint8Array<ArrayBuffer>], k.slice(`media/${s}/`.length + 3), { type: mimeOf(k) }));
  const audio = slot('audio');
  return { json, media: { mediaA: slot('mediaA'), mediaB: slot('mediaB'), fonts: slot('fonts'), audio: audio[0] ?? null } };
}

const MIME: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', mp4: 'video/mp4', m4v: 'video/mp4',
  mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', flac: 'audio/flac',
  ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2',
};
const mimeOf = (name: string) => MIME[name.split('.').pop()?.toLowerCase() ?? ''] ?? '';
