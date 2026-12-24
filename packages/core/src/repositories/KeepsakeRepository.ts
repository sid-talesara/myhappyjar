import type { DatabaseClient } from '../types/DatabaseClient';
import type { Keepsake } from '../types/Keepsake';
import { keepsakesEarned } from '../domain/keepsakes';
import { JarRepository } from './JarRepository';
import { NoteRepository } from './NoteRepository';

const IN_ORDER = `CASE kind WHEN 'first' THEN 0 WHEN 'fifty' THEN 1 WHEN 'hundred' THEN 2 ELSE 3 END`;

export class KeepsakeRepository {
  constructor(private readonly db: DatabaseClient) {}

  /** Adds whatever the jars have earned since the last time. It never removes one. */
  sync(): void {
    const notes = new NoteRepository(this.db);
    const known = new Set(this.listAll().map(({ year, kind }) => `${year}/${kind}`));
    for (const jar of new JarRepository(this.db).list()) {
      const days = notes.listByJar(jar.id).map((note) => note.date_key);
      for (const { kind, earned_on } of keepsakesEarned(jar, days)) {
        if (!known.has(`${jar.year}/${kind}`)) this.add({ year: jar.year, kind, earned_on, is_hung: 0 });
      }
    }
  }

  add({ year, kind, earned_on, is_hung }: Keepsake): void {
    this.db.run('INSERT OR IGNORE INTO keepsakes (year, kind, earned_on, is_hung) VALUES (?, ?, ?, ?)', [
      year,
      kind,
      earned_on,
      is_hung,
    ]);
  }

  /** Newest year first, and within a year in the order they are earned. */
  listAll(): Keepsake[] {
    return this.db.execute<Keepsake>(`SELECT * FROM keepsakes ORDER BY year DESC, ${IN_ORDER}`).rows;
  }

  listByYear(year: number): Keepsake[] {
    return this.db.execute<Keepsake>(`SELECT * FROM keepsakes WHERE year = ? ORDER BY ${IN_ORDER}`, [year]).rows;
  }

  /** Hangs everything a jar has earned so far on its string. */
  hang(year: number): void {
    this.db.run('UPDATE keepsakes SET is_hung = 1 WHERE year = ?', [year]);
  }
}
