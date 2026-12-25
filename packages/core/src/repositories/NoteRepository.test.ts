import { createTestDb } from './testDb';
import { runMigrations } from '../db/migrations';
import { NoteRepository } from './NoteRepository';
import { JarRepository } from './JarRepository';

function setup() {
  const db = createTestDb();
  runMigrations(db);
  const jarRepo = new JarRepository(db);
  const noteRepo = new NoteRepository(db);
  return { db, jarRepo, noteRepo };
}

describe('NoteRepository', () => {
  it('creates a note and retrieves it by date_key', () => {
    const { jarRepo, noteRepo } = setup();
    const jar = jarRepo.create({ year: 2024 });

    const note = noteRepo.create({
      jar_id: jar.id,
      date_key: '2024-06-15',
      text: 'A sunny afternoon',
      color: 'honey',
    });

    expect(note.id).toBeGreaterThan(0);
    expect(note.date_key).toBe('2024-06-15');
    expect(note.text).toBe('A sunny afternoon');
    expect(note.color).toBe('honey');
    expect(note.tags_json).toBe('[]');
    expect(note.emoji).toBeNull();
  });

  it('retrieves a note by date_key', () => {
    const { jarRepo, noteRepo } = setup();
    const jar = jarRepo.create({ year: 2024 });
    noteRepo.create({ jar_id: jar.id, date_key: '2024-06-15', text: 'Hello', color: 'cream' });

    const found = noteRepo.getByDateKey('2024-06-15');
    expect(found).not.toBeNull();
    expect(found!.text).toBe('Hello');
  });

  it('returns null for missing date_key', () => {
    const { noteRepo } = setup();
    expect(noteRepo.getByDateKey('2099-01-01')).toBeNull();
  });

  it('lists notes by jar', () => {
    const { jarRepo, noteRepo } = setup();
    const jar = jarRepo.create({ year: 2024 });
    noteRepo.create({ jar_id: jar.id, date_key: '2024-01-01', text: 'Day 1', color: 'cream' });
    noteRepo.create({ jar_id: jar.id, date_key: '2024-01-02', text: 'Day 2', color: 'ecru' });

    const notes = noteRepo.listByJar(jar.id);
    expect(notes.length).toBe(2);
  });

  it('updates a note', () => {
    const { jarRepo, noteRepo } = setup();
    const jar = jarRepo.create({ year: 2024 });
    const note = noteRepo.create({ jar_id: jar.id, date_key: '2024-06-15', text: 'Original', color: 'cream' });

    const updated = noteRepo.update(note.id, { text: 'Updated', color: 'rose', tags: ['joy'] });
    expect(updated.text).toBe('Updated');
    expect(updated.color).toBe('rose');
    expect(updated.tags_json).toBe('["joy"]');
  });

  it('counts notes by jar', () => {
    const { jarRepo, noteRepo } = setup();
    const jar = jarRepo.create({ year: 2024 });
    noteRepo.create({ jar_id: jar.id, date_key: '2024-01-01', text: 'A', color: 'cream' });
    noteRepo.create({ jar_id: jar.id, date_key: '2024-01-02', text: 'B', color: 'cream' });

    expect(noteRepo.count(jar.id)).toBe(2);
  });

  it('enforces UNIQUE date_key constraint', () => {
    const { jarRepo, noteRepo } = setup();
    const jar = jarRepo.create({ year: 2024 });
    noteRepo.create({ jar_id: jar.id, date_key: '2024-06-15', text: 'First', color: 'cream' });

    expect(() =>
      noteRepo.create({ jar_id: jar.id, date_key: '2024-06-15', text: 'Duplicate', color: 'cream' }),
    ).toThrow();
  });

  it('stores and retrieves emoji and tags', () => {
    const { jarRepo, noteRepo } = setup();
    const jar = jarRepo.create({ year: 2024 });
    const note = noteRepo.create({
      jar_id: jar.id,
      date_key: '2024-06-15',
      text: 'Emoji test',
      color: 'cream',
      emoji: '🌟',
      tags: ['gratitude', 'morning'],
    });

    expect(note.emoji).toBe('🌟');
    expect(note.tags_json).toBe('["gratitude","morning"]');
  });

  describe('what a note said before', () => {
    const written = () => {
      const { jarRepo, noteRepo } = setup();
      const jar = jarRepo.create({ year: 2024 });
      const note = noteRepo.create({
        jar_id: jar.id,
        date_key: '2024-06-15',
        text: 'It went badly',
        color: 'dusk',
        image_uri: 'a.jpg',
      });
      const later = (minutes: number) => new Date(Date.parse(note.created_at) + minutes * 60_000);
      const said = () => noteRepo.versions(note.id).map(({ text }) => text);
      return { noteRepo, note, later, said };
    };

    it('is kept once the first words have stood for ten minutes, however often they were touched up', () => {
      const { noteRepo, note, later, said } = written();
      noteRepo.update(note.id, { text: 'It went badly.' }, later(6));
      expect(said()).toEqual([]);
      noteRepo.update(note.id, { text: 'It went badly, but we laughed.' }, later(12));
      expect(said()).toEqual(['It went badly.']);
      noteRepo.update(note.id, { text: 'We laughed.' }, later(15));
      expect(said()).toEqual(['It went badly.']);
      noteRepo.update(note.id, { text: 'We laughed a lot.' }, later(60));
      expect(said()).toEqual(['We laughed.', 'It went badly.']);
      const [second, first] = noteRepo.versions(note.id);
      expect(first).toMatchObject({ written_at: note.created_at, replaced_at: later(12).toISOString() });
      expect(second.written_at).toBe(first.replaced_at);
    });

    it('is not kept when nothing was lost', () => {
      const { noteRepo, note, later, said } = written();
      noteRepo.update(note.id, { text: note.text, color: 'rose', audio_uri: 'b.m4a' }, later(60));
      expect(said()).toEqual([]);
    });

    it('holds on to a replaced photo until it is forgotten', () => {
      const { noteRepo, note, later } = written();
      noteRepo.update(note.id, { image_uri: 'c.jpg' }, later(60));
      expect(noteRepo.usesMedia('a.jpg')).toBe(true);
      noteRepo.deleteVersion(noteRepo.versions(note.id)[0].id);
      expect(noteRepo.usesMedia('a.jpg')).toBe(false);
      expect(noteRepo.usesMedia('c.jpg')).toBe(true);
    });

    it('goes when the note does', () => {
      const { noteRepo, note, later } = written();
      noteRepo.update(note.id, { text: 'Something else' }, later(60));
      noteRepo.delete(note.id);
      expect(noteRepo.versions(note.id)).toEqual([]);
      expect(noteRepo.usesMedia('a.jpg')).toBe(false);
    });
  });
});
