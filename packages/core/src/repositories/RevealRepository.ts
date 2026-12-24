import { DatabaseClient } from '../types/DatabaseClient';
import { RestrictedReveal } from '../types/RestrictedReveal';
import { Note } from '../types/Note';
import { revealCap } from '../domain/restrictedAccess';
import { pickResurfacedNotes } from '../domain/resurfacing';
import { JarRepository } from './JarRepository';
import { NoteRepository } from './NoteRepository';

export interface RevealAllowance {
  used: number;
  cap: number;
}

/** Early opening: the app picks which notes surface, up to 20% of the jar in total. */
export class RevealRepository {
  constructor(private readonly db: DatabaseClient) {}

  listByJar(jarId: number): RestrictedReveal[] {
    return this.db.execute<RestrictedReveal>(
      'SELECT * FROM restricted_reveals WHERE jar_id = ? ORDER BY id DESC',
      [jarId],
    ).rows;
  }

  /** Ids ever revealed. Kept on the jar so deleting a note does not refund the allowance. */
  revealedIds(jarId: number): number[] {
    const jar = new JarRepository(this.db).getById(jarId);
    return jar ? (JSON.parse(jar.restricted_reveals_json) as number[]) : [];
  }

  allowance(jarId: number): RevealAllowance {
    return {
      used: this.revealedIds(jarId).length,
      cap: revealCap(new NoteRepository(this.db).count(jarId)),
    };
  }

  /** Notes that could still surface today: never revealed and at least a week old. */
  hasEligible(jarId: number): boolean {
    const notes = new NoteRepository(this.db).listByJar(jarId);
    return pickResurfacedNotes(notes, this.revealedIds(jarId), 1).length > 0;
  }

  /** Up to `limit` notes the jar could give up now. Nothing is recorded until one is opened. */
  offer(jarId: number, limit = 3): Note[] {
    const notes = new NoteRepository(this.db);
    const { used, cap } = this.allowance(jarId);
    if (used >= cap) return [];
    const picks = pickResurfacedNotes(notes.listByJar(jarId), this.revealedIds(jarId), Math.min(limit, cap - used));
    return picks.map((pick) => notes.getById(pick.id)!);
  }

  /** Records that a note was opened before the year ended. Opening it again changes nothing. */
  open(note: Pick<Note, 'id' | 'jar_id'>): void {
    if (this.revealedIds(note.jar_id).includes(note.id)) return;
    this.db.run(
      `INSERT INTO restricted_reveals (jar_id, note_id, revealed_at, reason_key, reason_note)
       VALUES (?, ?, ?, 'unasked', NULL)`,
      [note.jar_id, note.id, new Date().toISOString()],
    );
    new JarRepository(this.db).trackReveal(note.jar_id, note.id);
  }
}
