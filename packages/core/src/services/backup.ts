import { z } from 'zod';
import type { DatabaseClient } from '../types/DatabaseClient';
import { KEEPSAKE_KINDS } from '../types/Keepsake';
import { JarRepository } from '../repositories/JarRepository';
import { KeepsakeRepository } from '../repositories/KeepsakeRepository';
import { NoteRepository } from '../repositories/NoteRepository';
import { PreferencesRepository } from '../repositories/PreferencesRepository';
import { RevealRepository } from '../repositories/RevealRepository';
import { NOTE_COLORS } from '../validators';
import { promptById } from '../prompts/dailyPrompts';

export const BACKUP_FORMAT_VERSION = 1;

const isRealDate = (key: string) => {
  const date = new Date(`${key}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(key);
};
const dateKey = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(isRealDate);
const flag = z.union([z.literal(0), z.literal(1)]);
/** A plain file name. Anything that could point outside the media folder is refused. */
const mediaName = z
  .string()
  .regex(/^[A-Za-z0-9_-][A-Za-z0-9._-]*$/)
  .nullable();

const backupSchema = z.object({
  app: z.literal('My Happy Jar'),
  format_version: z.number().int().positive(),
  exported_at: z.string(),
  settings: z.object({
    haptics_enabled: flag,
    sound_enabled: flag,
    prompt_enabled: flag,
    last_opened_jar_year: z.number().int().nullable(),
    // Backups made before these existed do not have them.
    owner_name: z.string().nullable().default(null),
    handwriting: z.string().nullable().default(null),
  }),
  /** Kept here because they stay even if notes behind them are later deleted. Older backups have none. */
  keepsakes: z
    .array(z.object({ year: z.number().int(), kind: z.enum(KEEPSAKE_KINDS), earned_on: dateKey }))
    .default([]),
  jars: z.array(
    z.object({
      year: z.number().int(),
      name: z.string().nullable(),
      created_at: z.string(),
      completed_at: z.string().nullable(),
      opened_at: z.string().nullable().default(null),
      /** Days whose notes were opened before the year ended. */
      opened_early: z.array(dateKey),
      reveals: z.array(
        z.object({
          date: dateKey,
          revealed_at: z.string(),
          reason_key: z.enum(['unasked', 'need_comfort', 'life_feels_heavy', 'celebrate_progress', 'want_perspective']),
          reason_note: z.string().nullable(),
        }),
      ),
      notes: z.array(
        z.object({
          date: dateKey,
          text: z.string().min(1),
          color: z.enum(NOTE_COLORS),
          emoji: z.string().nullable(),
          tags: z.array(z.string()),
          prompt_id: z.number().int().positive().nullable(),
          /** The question itself, for anyone reading the file without the app. */
          prompt: z.string().nullable(),
          photo_file: mediaName,
          audio_file: mediaName,
          created_at: z.string(),
          updated_at: z.string(),
          /** What the note said before it was changed, oldest first. Older backups have none. */
          earlier: z
            .array(
              z.object({
                text: z.string().min(1),
                color: z.enum(NOTE_COLORS),
                emoji: z.string().nullable(),
                photo_file: mediaName,
                audio_file: mediaName,
                written_at: z.string(),
                replaced_at: z.string(),
              }),
            )
            .default([]),
        }),
      ),
    }),
  ),
});

export type Backup = z.infer<typeof backupSchema>;

export class BackupError extends Error {
  constructor(readonly reason: 'not-a-backup' | 'newer-version') {
    super(reason);
    this.name = 'BackupError';
  }
}

/** Everything the user has made. The PIN and app lock stay behind on this phone. */
export function buildBackup(db: DatabaseClient, now: Date = new Date()): Backup {
  const notes = new NoteRepository(db);
  const reveals = new RevealRepository(db);
  const preferences = new PreferencesRepository(db).get()!;
  return {
    app: 'My Happy Jar',
    format_version: BACKUP_FORMAT_VERSION,
    exported_at: now.toISOString(),
    settings: {
      haptics_enabled: preferences.haptics_enabled ? 1 : 0,
      sound_enabled: preferences.sound_enabled ? 1 : 0,
      prompt_enabled: preferences.prompt_enabled ? 1 : 0,
      last_opened_jar_year: preferences.last_opened_jar_year ?? null,
      owner_name: preferences.owner_name ?? null,
      handwriting: preferences.handwriting ?? null,
    },
    keepsakes: new KeepsakeRepository(db).listAll().map(({ year, kind, earned_on }) => ({ year, kind, earned_on })),
    jars: new JarRepository(db).list().map((jar) => {
      const jarNotes = notes.listByJar(jar.id);
      const dates = new Map(jarNotes.map((note) => [note.id, note.date_key]));
      const datesOf = (ids: number[]) => ids.flatMap((id) => dates.get(id) ?? []);
      return {
        year: jar.year,
        name: jar.name,
        created_at: jar.created_at,
        completed_at: jar.completed_at,
        opened_at: jar.opened_at,
        opened_early: datesOf(reveals.revealedIds(jar.id)),
        // Oldest first, so restoring them in order keeps the newest on top.
        reveals: reveals
          .listByJar(jar.id)
          .reverse()
          .flatMap(({ note_id, revealed_at, reason_key, reason_note }) =>
            datesOf([note_id]).map((date) => ({ date, revealed_at, reason_key, reason_note })),
          ),
        notes: jarNotes.map((note) => ({
          date: note.date_key,
          text: note.text,
          color: note.color,
          emoji: note.emoji,
          tags: JSON.parse(note.tags_json) as string[],
          prompt_id: note.prompt_id,
          prompt: promptById(note.prompt_id),
          photo_file: note.image_uri,
          audio_file: note.audio_uri,
          created_at: note.created_at,
          updated_at: note.updated_at,
          earlier: notes
            .versions(note.id)
            .reverse()
            .map(({ text, color, emoji, image_uri, audio_uri, written_at, replaced_at }) => ({
              text,
              color,
              emoji,
              photo_file: image_uri,
              audio_file: audio_uri,
              written_at,
              replaced_at,
            })),
        })),
      };
    }),
  };
}

export function parseBackup(json: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new BackupError('not-a-backup');
  }
  const version = (raw as { format_version?: unknown } | null)?.format_version;
  if (typeof version === 'number' && version > BACKUP_FORMAT_VERSION) throw new BackupError('newer-version');
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) throw new BackupError('not-a-backup');
  return parsed.data;
}

/** The backup's notes for days this phone has nothing for. */
export function notesToRestore(db: DatabaseClient, backup: Backup) {
  const taken = new Set(new NoteRepository(db).listAll().map((note) => note.date_key));
  return backup.jars
    .flatMap((jar) => jar.notes)
    .filter((note) => !taken.has(note.date) && Boolean(taken.add(note.date)));
}

/**
 * Adds a backup's notes to this phone. It only ever adds: a day that already has a note
 * keeps it. Settings are taken from the backup only when this phone has no notes yet.
 */
export function restoreBackup(db: DatabaseClient, backup: Backup, now: Date = new Date()): { added: number } {
  const jars = new JarRepository(db);
  const incoming = notesToRestore(db, backup);
  const isFresh = new NoteRepository(db).listAll().length === 0;

  db.run('BEGIN');
  try {
    const idByDate = new Map<string, number>();
    for (const note of incoming) {
      const year = Number(note.date.slice(0, 4));
      const jar = jars.getCurrentYear(year) ?? jars.create({ year });
      const { lastInsertRowid } = db.run(
        `INSERT INTO notes (jar_id, date_key, text, color, emoji, tags_json, prompt_id, image_uri, audio_uri, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          jar.id,
          note.date,
          note.text,
          note.color,
          note.emoji,
          JSON.stringify(note.tags),
          note.prompt_id,
          note.photo_file,
          note.audio_file,
          note.created_at,
          note.updated_at,
        ],
      );
      idByDate.set(note.date, Number(lastInsertRowid));
      for (const version of note.earlier) {
        db.run(
          `INSERT INTO note_versions (note_id, text, color, emoji, image_uri, audio_uri, written_at, replaced_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            Number(lastInsertRowid),
            version.text,
            version.color,
            version.emoji,
            version.photo_file,
            version.audio_file,
            version.written_at,
            version.replaced_at,
          ],
        );
      }
    }

    for (const source of backup.jars) {
      const jar = jars.getCurrentYear(source.year);
      if (!jar) continue;
      if (isFresh) {
        db.run('UPDATE jars SET name = ?, created_at = ?, completed_at = ?, is_completed = ?, opened_at = ? WHERE id = ?', [
          source.name,
          source.created_at,
          source.completed_at,
          source.completed_at ? 1 : 0,
          source.opened_at,
          jar.id,
        ]);
      }
      for (const date of source.opened_early) {
        const id = idByDate.get(date);
        if (id !== undefined) jars.trackReveal(jar.id, id);
      }
      for (const reveal of source.reveals) {
        const id = idByDate.get(reveal.date);
        if (id === undefined) continue;
        db.run(
          `INSERT INTO restricted_reveals (jar_id, note_id, revealed_at, reason_key, reason_note)
           VALUES (?, ?, ?, ?, ?)`,
          [jar.id, id, reveal.revealed_at, reveal.reason_key, reveal.reason_note],
        );
      }
    }

    const keepsakes = new KeepsakeRepository(db);
    for (const keepsake of backup.keepsakes) keepsakes.add({ ...keepsake, is_hung: 1 });

    if (isFresh) new PreferencesRepository(db).update(backup.settings);
    jars.openYear(now.getFullYear());
    jars.list().forEach((jar) => jars.syncNoteCount(jar.id));
    db.run('COMMIT');
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
  return { added: incoming.length };
}
