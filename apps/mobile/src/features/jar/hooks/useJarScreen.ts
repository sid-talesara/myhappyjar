import { useMemo } from 'react';
import { calcStreak, JarRepository, NoteRepository, PreferencesRepository, toDateKey } from '@myhappyjar/core';
import type { Jar, Note } from '@myhappyjar/core';
import { useDb } from '../../../providers/DbProvider';
import { useDataVersion } from '../../../db/changes';

export interface JarScreenState {
  jar: Jar;
  notes: Note[];
  todayNote: Note | null;
  streak: number;
  /** The name on the tag. */
  owner: string | null;
  /** Last year's jar, until the user has been told it is open. */
  newlyOpenedJar: Jar | null;
}

export function useJarScreen(): JarScreenState {
  const db = useDb();
  const version = useDataVersion();
  const todayKey = toDateKey(new Date());

  return useMemo(() => {
    const jars = new JarRepository(db);
    const noteRepo = new NoteRepository(db);
    const jar = jars.openYear(new Date().getFullYear());

    const lastJar = jars.list().find((j) => j.is_completed && j.note_count > 0) ?? null;
    const preferences = new PreferencesRepository(db).get();
    const seenYear = preferences?.last_opened_jar_year ?? 0;

    return {
      jar,
      notes: noteRepo.listByJar(jar.id),
      todayNote: noteRepo.getByDateKey(todayKey),
      streak: calcStreak(noteRepo.listAll().map((note) => note.date_key)).currentStreak,
      owner: preferences?.owner_name ?? null,
      newlyOpenedJar: lastJar && lastJar.year > seenYear ? lastJar : null,
    };
    // `version` changes after every write; `todayKey` changes at midnight.
  }, [db, version, todayKey]);
}
