import { createTestDb } from '../repositories/testDb';
import { migrations, runMigrations } from '../db/migrations';
import { JarRepository } from '../repositories/JarRepository';
import { NoteRepository } from '../repositories/NoteRepository';
import { RevealRepository } from '../repositories/RevealRepository';
import { PreferencesRepository } from '../repositories/PreferencesRepository';
import { DEFAULT_PROMPTS, promptForDay } from '../prompts/defaultPrompts';
import { describeAge, groupByMonth, pickDailyMemories } from '../domain/memories';
import { deleteAllData } from './deleteAllData';
import { buildExport } from './exportData';
import { toDateKey } from '../domain/dateKey';

function setup() {
  const db = createTestDb();
  runMigrations(db);
  return {
    db,
    jars: new JarRepository(db),
    notes: new NoteRepository(db),
    reveals: new RevealRepository(db),
  };
}

function daysAgo(n: number): string {
  const date = new Date();
  date.setDate(date.getDate() - n);
  return toDateKey(date);
}

describe('year rollover', () => {
  it('completes earlier jars and opens a new one', () => {
    const { jars } = setup();
    const old = jars.openYear(2026);
    const next = jars.openYear(2027);
    expect(next.year).toBe(2027);
    expect(next.is_completed).toBe(0);
    expect(jars.getById(old.id)!.is_completed).toBe(1);
  });

  it('is idempotent', () => {
    const { jars } = setup();
    expect(jars.openYear(2026).id).toBe(jars.openYear(2026).id);
    expect(jars.list()).toHaveLength(1);
  });
});

describe('migration 2', () => {
  it('moves misfiled notes to the jar for their year and repairs counts', () => {
    const db = createTestDb();
    migrations[0].up(db);
    db.run('PRAGMA user_version = 1');
    const jars = new JarRepository(db);
    const notes = new NoteRepository(db);
    const jar = jars.create({ year: 2026 });
    notes.create({ jar_id: jar.id, date_key: '2026-12-31', text: 'a', color: 'cream' });
    notes.create({ jar_id: jar.id, date_key: '2027-01-01', text: 'b', color: 'cream' });

    runMigrations(db);

    expect(jars.getCurrentYear(2026)!.note_count).toBe(1);
    const next = jars.getCurrentYear(2027)!;
    expect(next.note_count).toBe(1);
    expect(notes.getByDateKey('2027-01-01')!.jar_id).toBe(next.id);
  });
});

describe('early opening', () => {
  function jarWith(count: number, firstAge = 10) {
    const ctx = setup();
    const jar = ctx.jars.create({ year: 2026 });
    for (let i = 0; i < count; i++) {
      ctx.notes.create({ jar_id: jar.id, date_key: daysAgo(firstAge + i), text: `n${i}`, color: 'honey' });
    }
    return { ...ctx, jar };
  }

  it('never reveals more than 20% in total, across requests', () => {
    const { reveals, jar } = jarWith(25);
    const first = reveals.reveal(jar.id, 'need_comfort', null);
    const second = reveals.reveal(jar.id, 'celebrate_progress', null);
    const third = reveals.reveal(jar.id, 'need_comfort', null);
    expect([first.length, second.length, third.length]).toEqual([3, 2, 0]);
    expect(new Set([...first, ...second].map((n) => n.id)).size).toBe(5);
    expect(reveals.allowance(jar.id)).toEqual({ used: 5, cap: 5 });
  });

  it('does not refund the allowance when a revealed note is deleted', () => {
    const { reveals, notes, jar } = jarWith(10);
    const [note] = reveals.reveal(jar.id, 'need_comfort', null, 1);
    notes.delete(note.id);
    expect(reveals.allowance(jar.id).used).toBe(1);
    expect(reveals.listByJar(jar.id)).toHaveLength(0);
  });

  it('reveals nothing from a small or very recent jar', () => {
    const small = jarWith(4);
    expect(small.reveals.reveal(small.jar.id, 'need_comfort', null)).toEqual([]);
    const recent = jarWith(6, 0);
    expect(recent.reveals.hasEligible(recent.jar.id)).toBe(false);
  });
});

describe('memories', () => {
  it.each([
    ['2026-12-24', 'Today'],
    ['2026-12-23', 'Yesterday'],
    ['2026-12-10', '2 weeks ago'],
    ['2026-09-24', '3 months ago'],
    ['2025-12-24', 'One year ago today'],
    ['2024-12-24', '2 years ago today'],
    ['2025-11-01', 'Over a year ago'],
  ])('describes %s as %s', (key, expected) => {
    expect(describeAge(key, '2026-12-24')).toBe(expected);
  });

  it('puts anniversaries first and stays stable through the day', () => {
    const { jars, notes } = setup();
    const jar = jars.create({ year: 2025 });
    for (let d = 1; d <= 28; d++) {
      const day = String(d).padStart(2, '0');
      notes.create({ jar_id: jar.id, date_key: `2025-12-${day}`, text: day, color: 'cream' });
    }
    const all = notes.listAll();
    const picks = pickDailyMemories(all, '2026-12-24');
    expect(picks[0].date_key).toBe('2025-12-24');
    expect(pickDailyMemories(all, '2026-12-24')).toEqual(picks);
    expect(groupByMonth(all)[0].notes[0].date_key).toBe('2025-12-28');
  });
});

describe('daily prompt', () => {
  it('uses every prompt before repeating', () => {
    const start = Date.UTC(2026, 11, 24);
    const ids = DEFAULT_PROMPTS.map(
      (_, i) => promptForDay(new Date(start + i * 86_400_000).toISOString().slice(0, 10)).id,
    );
    expect(new Set(ids).size).toBe(DEFAULT_PROMPTS.length);
  });
});

describe('export and delete', () => {
  it('exports structured notes, then deletes everything', () => {
    const { db, jars, notes } = setup();
    const jar = jars.openYear(2026);
    notes.create({ jar_id: jar.id, date_key: '2026-03-02', text: 'Hi', color: 'rose', tags: ['x'], prompt_id: 1 });
    const data = buildExport(db);
    expect(data.jars[0].notes[0]).toMatchObject({ date: '2026-03-02', tags: ['x'], prompt: DEFAULT_PROMPTS[0] });

    new PreferencesRepository(db).update({ onboarding_completed: 1, app_lock_enabled: 1 });
    deleteAllData(db);
    expect(jars.list()).toEqual([]);
    expect(notes.listAll()).toEqual([]);
    expect(new PreferencesRepository(db).get()).toMatchObject({ onboarding_completed: 0, app_lock_enabled: 0 });
  });
});
