import { useMemo } from 'react';
import {
  groupByMonth,
  JarRepository,
  NoteRepository,
  pickDailyMemories,
  RevealRepository,
  toDateKey,
  type MonthGroup,
  type Note,
} from '@myhappyjar/core';
import { useDb } from '../../providers/DbProvider';
import { useDataVersion } from '../../db/changes';

export interface Memories {
  todayKey: string;
  /** Today's selection from completed jars. */
  fromPastYears: Note[];
  /** Notes already opened early from this year's jar, latest first. */
  openedEarly: Note[];
  /** Everything the user may browse now: completed jars, opened notes and today's. */
  archive: MonthGroup[];
}

export function useMemories(): Memories {
  const db = useDb();
  const version = useDataVersion();
  const todayKey = toDateKey(new Date());

  return useMemo(() => {
    const jars = new JarRepository(db);
    const current = jars.openYear(new Date().getFullYear());
    const completedIds = new Set(
      jars
        .list()
        .filter((jar) => jar.is_completed)
        .map((jar) => jar.id),
    );

    const all = new NoteRepository(db).listAll();
    const byId = new Map(all.map((note) => [note.id, note]));
    const past = all.filter((note) => completedIds.has(note.jar_id));
    const openedEarly = new RevealRepository(db)
      .listByJar(current.id)
      .map((reveal) => byId.get(reveal.note_id))
      .filter((note): note is Note => note !== undefined);
    const today = all.filter((note) => note.date_key === todayKey);

    return {
      todayKey,
      fromPastYears: pickDailyMemories(past, todayKey),
      openedEarly,
      archive: groupByMonth([...past, ...openedEarly, ...today]),
    };
  }, [db, version, todayKey]);
}
