import { createTestDb } from '../repositories/testDb';
import { runMigrations } from '../db/migrations';
import { JarRepository } from '../repositories/JarRepository';
import { NoteRepository } from '../repositories/NoteRepository';
import { PreferencesRepository } from '../repositories/PreferencesRepository';
import { RevealRepository } from '../repositories/RevealRepository';
import { BackupError, buildBackup, parseBackup, restoreBackup } from './backup';

const NOW = new Date(2026, 11, 24);

function phone() {
  const db = createTestDb();
  runMigrations(db);
  const jars = new JarRepository(db);
  const notes = new NoteRepository(db);
  const write = (date_key: string, text: string, extra = {}) =>
    notes.create({ jar_id: jars.openYear(Number(date_key.slice(0, 4))).id, date_key, text, color: 'dusk', ...extra });
  return { db, jars, notes, write };
}

function wellUsedPhone() {
  const old = phone();
  old.write('2025-05-01', 'Last year');
  for (let day = 10; day < 25; day++) old.write(`2026-03-${day}`, `Day ${day}`);
  old.write('2026-04-01', 'With a photo', {
    emoji: '🌻',
    tags: ['garden'],
    prompt_id: 3,
    image_uri: '1-a.jpg',
    audio_uri: '1-b.m4a',
  });
  old.jars.list().forEach((jar) => old.jars.syncNoteCount(jar.id));
  const edited = old.notes.getByDateKey('2026-04-01')!;
  old.notes.update(edited.id, { text: 'With another photo', image_uri: '1-c.jpg' }, new Date(Date.now() + 3_600_000));
  const reveals = new RevealRepository(old.db);
  reveals.offer(old.jars.openYear(2026).id).forEach((note) => reveals.open(note));
  new PreferencesRepository(old.db).update({ sound_enabled: 0, app_lock_enabled: 1 });
  return old;
}

const send = (db: ReturnType<typeof phone>['db']) => parseBackup(JSON.stringify(buildBackup(db, NOW)));

it('moves everything to a new phone, except the app lock', () => {
  const old = wellUsedPhone();
  const next = phone();
  next.jars.openYear(2026); // Opening the app creates this year's jar before any restore.
  expect(restoreBackup(next.db, send(old.db), NOW)).toEqual({ added: 17 });

  expect(buildBackup(next.db, NOW)).toEqual(buildBackup(old.db, NOW));
  const edited = next.notes.getByDateKey('2026-04-01')!;
  expect(next.notes.versions(edited.id)).toMatchObject([{ text: 'With a photo', image_uri: '1-a.jpg' }]);
  expect(next.jars.list().map(({ year, is_completed, note_count }) => [year, is_completed, note_count])).toEqual([
    [2026, 0, 16],
    [2025, 1, 1],
  ]);
  expect(new PreferencesRepository(next.db).get()).toMatchObject({ sound_enabled: 0, app_lock_enabled: 0 });
  const jar = next.jars.openYear(2026).id;
  expect(new RevealRepository(next.db).allowance(jar)).toEqual(
    new RevealRepository(old.db).allowance(old.jars.openYear(2026).id),
  );
});

it('never replaces a note or a setting already on the phone', () => {
  const backup = send(wellUsedPhone().db);
  const current = phone();
  current.write('2026-03-12', 'Mine');
  expect(restoreBackup(current.db, backup, NOW)).toEqual({ added: 16 });
  expect(current.notes.getByDateKey('2026-03-12')?.text).toBe('Mine');
  expect(new PreferencesRepository(current.db).get()?.sound_enabled).toBe(1);
  expect(restoreBackup(current.db, backup, NOW)).toEqual({ added: 0 });
});

it('leaves the phone untouched when a restore fails part way', () => {
  const backup = send(wellUsedPhone().db);
  const current = phone();
  current.write('2026-01-01', 'Mine');
  const { run } = current.db;
  let inserts = 0;
  const failing = {
    ...current.db,
    run(sql: string, args?: unknown[]) {
      if (sql.startsWith('INSERT INTO notes') && ++inserts === 5) throw new Error('disk full');
      return run(sql, args);
    },
  };
  expect(() => restoreBackup(failing, backup, NOW)).toThrow('disk full');
  expect(current.notes.listAll()).toHaveLength(1);
});

it('refuses files it should not trust', () => {
  const reasonFor = (json: string) => {
    try {
      parseBackup(json);
      return null;
    } catch (error) {
      return (error as BackupError).reason;
    }
  };
  const good = buildBackup(wellUsedPhone().db, NOW);
  const withNote = (change: object) =>
    JSON.stringify({ ...good, jars: [{ ...good.jars[0], notes: [{ ...good.jars[0].notes[0], ...change }] }] });

  expect(reasonFor(withNote({}))).toBeNull();
  expect(reasonFor('hello')).toBe('not-a-backup');
  expect(reasonFor('null')).toBe('not-a-backup');
  expect(reasonFor(withNote({ photo_file: '../myhappyjar.db' }))).toBe('not-a-backup');
  expect(reasonFor(withNote({ date: '2026-02-31' }))).toBe('not-a-backup');
  expect(reasonFor(JSON.stringify({ ...good, format_version: 99 }))).toBe('newer-version');
});
