import { useMemo } from 'react';
import {
  groupByMonth,
  JarRepository,
  memoryOfTheDay,
  NoteRepository,
  RevealRepository,
  toDateKey,
  type DailyMemory,
  type MonthGroup,
  type Note,
} from '@myhappyjar/core';
import { useDb } from '../../providers/DbProvider';
import { useDataVersion } from '../../db/changes';

export interface Memories {
  todayKey: string;
  /** The one old note that slipped out today. */
  today: DailyMemory | null;
  /** Notes already opened early from this year's jar, latest first. */
  openedEarly: Note[];
  /** Everything the user may browse now: jars whose seal is broken, opened notes and today's. */
  archive: MonthGroup[];
}

export function useMemories(): Memories {
  const db = useDb();
  const version = useDataVersion();
  const todayKey = toDateKey(new Date());

  return useMemo(() => {
    const jars = new JarRepository(db);
    const current = jars.openYear(new Date().getFullYear());
    const openedIds = new Set(
      jars
        .list()
        .filter((jar) => jar.is_completed && jar.opened_at)
        .map((jar) => jar.id),
    );

    const all = new NoteRepository(db).listAll();
    const byId = new Map(all.map((note) => [note.id, note]));
    const past = all.filter((note) => openedIds.has(note.jar_id));
    const openedEarly = new RevealRepository(db)
      .listByJar(current.id)
      .map((reveal) => byId.get(reveal.note_id))
      .filter((note): note is Note => note !== undefined);
    const written = all.filter((note) => note.date_key === todayKey);

    return {
      todayKey,
      today: memoryOfTheDay(db, todayKey),
      openedEarly,
      archive: groupByMonth([...past, ...openedEarly, ...written]),
    };
  }, [db, version, todayKey]);
}
