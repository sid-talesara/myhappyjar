import { DatabaseClient } from '../types/DatabaseClient';
import { RestrictedReveal, RevealReasonKey } from '../types/RestrictedReveal';
import { Note } from '../types/Note';
import { canRevealMore, revealCap } from '../domain/restrictedAccess';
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

  /** Surfaces up to `limit` new notes and records them. Returns the notes revealed. */
  reveal(jarId: number, reason: RevealReasonKey, reasonNote: string | null, limit = 3): Note[] {
    const jars = new JarRepository(this.db);
    const notes = new NoteRepository(this.db);
    const jar = jars.getById(jarId);
    if (!jar) throw new Error(`Jar ${jarId} not found`);

    const { used, cap } = this.allowance(jarId);
    if (!canRevealMore(used, notes.count(jarId), jar.is_completed === 1)) return [];

    const picks = pickResurfacedNotes(
      notes.listByJar(jarId),
      this.revealedIds(jarId),
      Math.min(limit, cap - used),
    );
    const now = new Date().toISOString();
    for (const pick of picks) {
      this.db.run(
        `INSERT INTO restricted_reveals (jar_id, note_id, revealed_at, reason_key, reason_note)
         VALUES (?, ?, ?, ?, ?)`,
        [jarId, pick.id, now, reason, reasonNote],
      );
      jars.trackReveal(jarId, pick.id);
    }
    return picks.map((pick) => notes.getById(pick.id)!);
  }
}
