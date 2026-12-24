import { DatabaseClient } from '../types/DatabaseClient';
import { RestrictedReveal, RevealReasonKey } from '../types/RestrictedReveal';
import { Note } from '../types/Note';
import { addDays } from '../domain/dateKey';
import { suits } from '../domain/reasons';
import { revealCap } from '../domain/restrictedAccess';
import { pickResurfacedNotes, RESTS_FOR_DAYS } from '../domain/resurfacing';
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
    return this.db.execute<RestrictedReveal>('SELECT * FROM restricted_reveals WHERE jar_id = ? ORDER BY id DESC', [
      jarId,
    ]).rows;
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

  /** The first day on which a note that was never revealed has rested enough. Null when there is none. */
  readyOn(jarId: number): string | null {
    const revealed = this.revealedIds(jarId);
    const resting = new NoteRepository(this.db).listByJar(jarId).filter(({ id }) => !revealed.includes(id));
    if (resting.length === 0) return null;
    const oldest = resting.reduce((first, { date_key }) => (date_key < first ? date_key : first), resting[0].date_key);
    return addDays(oldest, RESTS_FOR_DAYS);
  }

  /**
   * Up to `limit` notes the jar could give up now, those that suit the reason first. Nothing is
   * recorded until one is opened.
   */
  offer(jarId: number, limit = 3, reason: RevealReasonKey = 'unasked'): Note[] {
    const notes = new NoteRepository(this.db);
    const { used, cap } = this.allowance(jarId);
    if (used >= cap) return [];
    return pickResurfacedNotes(
      notes.listByJar(jarId),
      this.revealedIds(jarId),
      Math.min(limit, cap - used),
      RESTS_FOR_DAYS,
      (note, among) => suits(reason, note, among),
    );
  }

  /** Records that a note was opened before the year ended. Opening it again changes nothing. */
  open(note: Pick<Note, 'id' | 'jar_id'>, reason: RevealReasonKey = 'unasked'): void {
    if (this.revealedIds(note.jar_id).includes(note.id)) return;
    this.db.run(
      `INSERT INTO restricted_reveals (jar_id, note_id, revealed_at, reason_key, reason_note)
       VALUES (?, ?, ?, ?, NULL)`,
      [note.jar_id, note.id, new Date().toISOString(), reason],
    );
    new JarRepository(this.db).trackReveal(note.jar_id, note.id);
  }
}
