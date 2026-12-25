import type { DatabaseClient } from '../types/DatabaseClient';
import type { Note } from '../types/Note';
import { diffInDays, parseDateKey } from '../domain/dateKey';
import { pickForDay } from '../domain/memories';
import { RESTS_FOR_DAYS } from '../domain/resurfacing';
import { JarRepository } from '../repositories/JarRepository';
import { NoteRepository } from '../repositories/NoteRepository';
import { PreferencesRepository } from '../repositories/PreferencesRepository';
import { RevealRepository } from '../repositories/RevealRepository';

export interface DailyMemory {
  note: Note;
  /** It has been unfolded today. */
  opened: boolean;
}

/** With fewer notes than this to choose from, the same ones would keep coming back. */
const ENOUGH = 5;

/**
 * The one old note that slips out of a jar today. It comes from an earlier year if there is one,
 * and otherwise from the notes of this year that were already opened. In a first year, a new one
 * also slips out every Sunday, as long as the jar still has some to give early.
 */
export function memoryOfTheDay(db: DatabaseClient, todayKey: string): DailyMemory | null {
  const notes = new NoteRepository(db);
  const preferences = new PreferencesRepository(db).get();
  if (preferences?.last_memory_key === todayKey) {
    const note = preferences.last_memory_note_id === null ? null : notes.getById(preferences.last_memory_note_id);
    return note && { note, opened: true };
  }

  const pick = (from: Note[]): DailyMemory | null => {
    const note = pickForDay(from, todayKey);
    return note && { note, opened: false };
  };
  const { year, month, day } = parseDateKey(todayKey);
  const jars = new JarRepository(db).list();
  // A finished jar keeps its secrets until its seal is broken.
  const openJars = new Set(jars.filter((jar) => jar.is_completed && jar.opened_at).map((jar) => jar.id));
  const all = notes.listAll();
  const past = all.filter((note) => openJars.has(note.jar_id));
  if (past.length >= ENOUGH) return pick(past);

  const current = jars.find((jar) => jar.year === year);
  if (!current) return pick(past);
  const reveals = new RevealRepository(db);
  const revealed = new Set(reveals.revealedIds(current.id));
  const rested = all.filter(
    (note) => note.jar_id === current.id && diffInDays(note.date_key, todayKey) >= RESTS_FOR_DAYS,
  );
  const { used, cap } = reveals.allowance(current.id);
  const isSunday = new Date(year, month - 1, day).getDay() === 0;
  if (isSunday && used < cap) {
    const fresh = pick(rested.filter((note) => !revealed.has(note.id)));
    if (fresh) return fresh;
  }
  const known = [...past, ...rested.filter((note) => revealed.has(note.id))];
  return known.length >= ENOUGH ? pick(known) : null;
}

/** Remembers that today's old note was unfolded. A note of this year counts as opened early. */
export function openMemoryOfTheDay(db: DatabaseClient, note: Note, todayKey: string): void {
  new PreferencesRepository(db).update({ last_memory_key: todayKey, last_memory_note_id: note.id });
  const jar = new JarRepository(db).getById(note.jar_id);
  if (jar && !jar.is_completed) new RevealRepository(db).open(note);
}
