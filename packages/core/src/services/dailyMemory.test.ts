import { createTestDb } from '../repositories/testDb';
import { runMigrations } from '../db/migrations';
import { JarRepository } from '../repositories/JarRepository';
import { NoteRepository } from '../repositories/NoteRepository';
import { RevealRepository } from '../repositories/RevealRepository';
import { memoryOfTheDay, openMemoryOfTheDay } from './dailyMemory';

const SUNDAY = '2026-06-28';
const MONDAY = '2026-06-29';

function withNotes(year: number, count: number) {
  const db = createTestDb();
  runMigrations(db);
  const jars = new JarRepository(db);
  const notes = new NoteRepository(db);
  const jar = jars.create({ year });
  for (let day = 1; day <= count; day++) {
    const date_key = `${year}-05-${String(day).padStart(2, '0')}`;
    notes.create({ jar_id: jar.id, date_key, text: date_key, color: 'cream' });
  }
  jars.openYear(2026);
  return { db, jars, notes, jar, reveals: new RevealRepository(db) };
}

describe('the memory of the day', () => {
  it('comes from an earlier year once that jar has been opened, and stays the same all day', () => {
    const { db, jars, jar } = withNotes(2025, 20);
    expect(memoryOfTheDay(db, MONDAY)).toBeNull();
    jars.markOpened(jar.id);
    const memory = memoryOfTheDay(db, MONDAY)!;
    expect(memory).toEqual(memoryOfTheDay(db, MONDAY));
    expect(memoryOfTheDay(db, '2026-05-07')!.note.date_key).toBe('2025-05-07');

    openMemoryOfTheDay(db, memory.note, MONDAY);
    expect(memoryOfTheDay(db, MONDAY)).toMatchObject({ opened: true, note: { id: memory.note.id } });
    expect(memoryOfTheDay(db, '2026-06-30')!.opened).toBe(false);
  });

  it('slips out of this year’s jar on Sundays only, and counts as opened early', () => {
    const { db, jar, reveals } = withNotes(2026, 20);
    expect(memoryOfTheDay(db, MONDAY)).toBeNull();
    const memory = memoryOfTheDay(db, SUNDAY)!;
    openMemoryOfTheDay(db, memory.note, SUNDAY);
    expect(reveals.allowance(jar.id)).toEqual({ used: 1, cap: 4 });
  });

  it('stops when the jar has nothing more to give early', () => {
    const { db, jar, notes, reveals } = withNotes(2026, 10);
    notes.listByJar(jar.id).slice(0, 2).forEach((note) => reveals.open(note));
    expect(memoryOfTheDay(db, SUNDAY)).toBeNull();
  });

  it('is gone for the day when its note is deleted', () => {
    const { db, notes } = withNotes(2026, 20);
    const { note } = memoryOfTheDay(db, SUNDAY)!;
    openMemoryOfTheDay(db, note, SUNDAY);
    notes.delete(note.id);
    expect(memoryOfTheDay(db, SUNDAY)).toBeNull();
  });
});
