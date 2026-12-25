import { DatabaseClient } from '../types/DatabaseClient';
import type { NoteVersion } from '../types/NoteVersion';
import { Note, CreateNoteInput, UpdateNoteInput } from '../types/Note';

/** Changes this soon after the words were written are the same thought, still being put down. */
const SAME_THOUGHT_MS = 10 * 60_000;

export class NoteRepository {
  constructor(private readonly db: DatabaseClient) {}

  create(input: CreateNoteInput): Note {
    const now = new Date().toISOString();
    const tagsJson = JSON.stringify(input.tags ?? []);
    const result = this.db.run(
      `INSERT INTO notes (jar_id, date_key, text, color, emoji, tags_json, prompt_id, image_uri, audio_uri, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.jar_id,
        input.date_key,
        input.text,
        input.color,
        input.emoji ?? null,
        tagsJson,
        input.prompt_id ?? null,
        input.image_uri ?? null,
        input.audio_uri ?? null,
        now,
        now,
      ],
    );
    return this.getById(result.lastInsertRowid as number)!;
  }

  getById(id: number): Note | null {
    const rows = this.db.execute<Note>('SELECT * FROM notes WHERE id = ?', [id]).rows;
    return rows[0] ?? null;
  }

  getByDateKey(dateKey: string): Note | null {
    const rows = this.db.execute<Note>('SELECT * FROM notes WHERE date_key = ?', [dateKey]).rows;
    return rows[0] ?? null;
  }

  listByJar(jarId: number): Note[] {
    return this.db.execute<Note>('SELECT * FROM notes WHERE jar_id = ? ORDER BY date_key ASC', [jarId]).rows;
  }

  /** Every note across all jars, oldest first. */
  listAll(): Note[] {
    return this.db.execute<Note>('SELECT * FROM notes ORDER BY date_key ASC').rows;
  }

  delete(id: number): void {
    this.db.run('DELETE FROM restricted_reveals WHERE note_id = ?', [id]);
    this.db.run('DELETE FROM note_versions WHERE note_id = ?', [id]);
    this.db.run('DELETE FROM notes WHERE id = ?', [id]);
  }

  /** What a note said before, newest first. */
  versions(noteId: number): NoteVersion[] {
    return this.db.execute<NoteVersion>('SELECT * FROM note_versions WHERE note_id = ? ORDER BY id DESC', [noteId])
      .rows;
  }

  deleteVersion(id: number): void {
    this.db.run('DELETE FROM note_versions WHERE id = ?', [id]);
  }

  /** Whether any note, or anything a note said before, still shows this photo or recording. */
  usesMedia(name: string): boolean {
    const { rows } = this.db.execute(
      `SELECT 1 FROM notes WHERE image_uri = ? OR audio_uri = ?
       UNION ALL SELECT 1 FROM note_versions WHERE image_uri = ? OR audio_uri = ? LIMIT 1`,
      [name, name, name, name],
    );
    return rows.length > 0;
  }

  /** Keeps what the note said, if this change would lose any of it. */
  private keepVersion(before: Note, after: UpdateNoteInput, now: Date): void {
    const lost =
      (after.text !== undefined && after.text !== before.text) ||
      (after.image_uri !== undefined && before.image_uri !== null && after.image_uri !== before.image_uri) ||
      (after.audio_uri !== undefined && before.audio_uri !== null && after.audio_uri !== before.audio_uri);
    if (!lost) return;
    const writtenAt = this.versions(before.id)[0]?.replaced_at ?? before.created_at;
    if (now.getTime() - Date.parse(writtenAt) < SAME_THOUGHT_MS) return;
    this.db.run(
      `INSERT INTO note_versions (note_id, text, color, emoji, image_uri, audio_uri, written_at, replaced_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        before.id,
        before.text,
        before.color,
        before.emoji,
        before.image_uri,
        before.audio_uri,
        writtenAt,
        now.toISOString(),
      ],
    );
  }

  update(id: number, input: UpdateNoteInput, at: Date = new Date()): Note {
    const existing = this.getById(id);
    if (!existing) throw new Error(`Note ${id} not found`);

    const tagsJson = input.tags !== undefined ? JSON.stringify(input.tags) : existing.tags_json;
    const now = at.toISOString();

    this.keepVersion(existing, input, at);
    this.db.run(
      `UPDATE notes SET
        text = ?, color = ?, emoji = ?, tags_json = ?,
        prompt_id = ?, image_uri = ?, audio_uri = ?, updated_at = ?
       WHERE id = ?`,
      [
        input.text ?? existing.text,
        input.color ?? existing.color,
        input.emoji !== undefined ? input.emoji : existing.emoji,
        tagsJson,
        input.prompt_id !== undefined ? input.prompt_id : existing.prompt_id,
        input.image_uri !== undefined ? input.image_uri : existing.image_uri,
        input.audio_uri !== undefined ? input.audio_uri : existing.audio_uri,
        now,
        id,
      ],
    );

    return this.getById(id)!;
  }

  count(jarId: number): number {
    const rows = this.db.execute<{ cnt: number }>('SELECT COUNT(*) as cnt FROM notes WHERE jar_id = ?', [jarId]).rows;
    return rows[0]?.cnt ?? 0;
  }
}
