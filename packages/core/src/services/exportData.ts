import { DatabaseClient } from '../types/DatabaseClient';
import { JarRepository } from '../repositories/JarRepository';
import { NoteRepository } from '../repositories/NoteRepository';
import { DEFAULT_PROMPTS } from '../prompts/defaultPrompts';

export const EXPORT_FORMAT_VERSION = 1;

/** Builds a structured backup. Media is listed by file name; the files are not embedded. */
export function buildExport(db: DatabaseClient, now: Date = new Date()) {
  const notes = new NoteRepository(db);
  return {
    app: 'My Happy Jar',
    format_version: EXPORT_FORMAT_VERSION,
    exported_at: now.toISOString(),
    jars: new JarRepository(db).list().map((jar) => ({
      year: jar.year,
      name: jar.name,
      completed: jar.is_completed === 1,
      notes: notes.listByJar(jar.id).map((note) => ({
        date: note.date_key,
        text: note.text,
        color: note.color,
        emoji: note.emoji,
        tags: JSON.parse(note.tags_json) as string[],
        prompt: note.prompt_id ? (DEFAULT_PROMPTS[note.prompt_id - 1] ?? null) : null,
        photo_file: note.image_uri,
        audio_file: note.audio_uri,
        created_at: note.created_at,
        updated_at: note.updated_at,
      })),
    })),
  };
}
