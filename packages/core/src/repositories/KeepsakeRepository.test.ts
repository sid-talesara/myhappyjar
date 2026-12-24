import { createTestDb } from './testDb';
import { runMigrations } from '../db/migrations';
import { buildBackup, parseBackup, restoreBackup } from '../services/backup';
import { deleteAllData } from '../services/deleteAllData';
import { JarRepository } from './JarRepository';
import { KeepsakeRepository } from './KeepsakeRepository';
import { NoteRepository } from './NoteRepository';

function phone() {
  const db = createTestDb();
  runMigrations(db);
  const jars = new JarRepository(db);
  const notes = new NoteRepository(db);
  const keepsakes = new KeepsakeRepository(db);
  const write = (year: number, count: number) => {
    const jar = jars.getCurrentYear(year) ?? jars.create({ year });
    const start = notes.count(jar.id);
    for (let i = start; i < start + count; i++) {
      const date_key = new Date(Date.UTC(year, 0, 1 + i)).toISOString().slice(0, 10);
      notes.create({ jar_id: jar.id, date_key, text: 'x', color: 'cream' });
    }
    keepsakes.sync();
  };
  const kinds = (year: number) => keepsakes.listByYear(year).map((k) => k.kind);
  return { db, jars, notes, keepsakes, write, kinds };
}

describe('keepsakes', () => {
  it('come with the first, fiftieth and hundredth note, dated to that day', () => {
    const { write, kinds, keepsakes } = phone();
    write(2026, 1);
    expect(kinds(2026)).toEqual(['first']);
    write(2026, 48);
    expect(kinds(2026)).toEqual(['first']);
    write(2026, 1);
    expect(kinds(2026)).toEqual(['first', 'fifty']);
    write(2026, 50);
    expect(keepsakes.listByYear(2026).map((k) => k.earned_on)).toEqual(['2026-01-01', '2026-02-19', '2026-04-10']);
  });

  it('seal a finished year, unless its jar is empty', () => {
    const { write, kinds, jars, keepsakes } = phone();
    write(2025, 3);
    jars.create({ year: 2024 });
    jars.openYear(2026);
    keepsakes.sync();
    expect(kinds(2025)).toEqual(['first', 'year']);
    expect(kinds(2024)).toEqual([]);
  });

  it('are never lost when notes are deleted, nor shown twice', () => {
    const { write, kinds, notes, keepsakes } = phone();
    write(2026, 50);
    keepsakes.hang(2026);
    notes.delete(notes.listAll()[49].id);
    keepsakes.sync();
    expect(kinds(2026)).toEqual(['first', 'fifty']);
    write(2026, 1);
    expect(keepsakes.listAll().every((k) => k.is_hung === 1)).toBe(true);
  });

  it('travel in a backup, and older backups still open', () => {
    const old = phone();
    old.write(2026, 50);
    old.notes.delete(old.notes.listAll()[0].id);
    const file = JSON.stringify(buildBackup(old.db));
    const next = phone();
    restoreBackup(next.db, parseBackup(file), new Date(2026, 5, 1));
    expect(next.kinds(2026)).toEqual(['first', 'fifty']);

    const older = JSON.parse(file);
    delete older.keepsakes;
    expect(parseBackup(JSON.stringify(older)).keepsakes).toEqual([]);
  });

  it('go when everything is deleted', () => {
    const { db, write, keepsakes } = phone();
    write(2026, 1);
    deleteAllData(db);
    expect(keepsakes.listAll()).toEqual([]);
  });
});
