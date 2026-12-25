import { useMemo } from 'react';
import {
  JarRepository,
  memoryOfTheDay,
  KeepsakeRepository,
  NoteRepository,
  PreferencesRepository,
  toDateKey,
} from '@myhappyjar/core';
import type { Jar, KeepsakeKind, Note } from '@myhappyjar/core';
import { useDb } from '../../../providers/DbProvider';
import { useDataVersion } from '../../../db/changes';

export interface JarScreenState {
  jar: Jar;
  notes: Note[];
  todayNote: Note | null;
  /** The name on the tag. */
  owner: string | null;
  /** The old note that slipped out today, until it is unfolded. */
  slipped: Note | null;
  /** What hangs on this jar's string. */
  keepsakes: KeepsakeKind[];
  /** The latest one earned, until the user has hung it up. */
  newKeepsake: KeepsakeKind | null;
  /** Last year's jar, until its seal is broken. */
  fullJar: Jar | null;
}

export function useJarScreen(): JarScreenState {
  const db = useDb();
  const version = useDataVersion();
  const todayKey = toDateKey(new Date());

  return useMemo(() => {
    const jars = new JarRepository(db);
    const noteRepo = new NoteRepository(db);
    const jar = jars.openYear(new Date().getFullYear());

    const keepsakeRepo = new KeepsakeRepository(db);
    keepsakeRepo.sync();
    const earned = keepsakeRepo.listByYear(jar.year);

    const lastJar = jars.list().find((j) => j.is_completed && j.note_count > 0) ?? null;
    const preferences = new PreferencesRepository(db).get();

    const memory = memoryOfTheDay(db, todayKey);

    return {
      slipped: memory && !memory.opened ? memory.note : null,
      jar,
      notes: noteRepo.listByJar(jar.id),
      todayNote: noteRepo.getByDateKey(todayKey),
      owner: preferences?.owner_name ?? null,
      keepsakes: earned.filter((keepsake) => keepsake.is_hung).map((keepsake) => keepsake.kind),
      newKeepsake: earned.filter((keepsake) => !keepsake.is_hung).pop()?.kind ?? null,
      fullJar: lastJar && !lastJar.opened_at ? lastJar : null,
    };
    // `version` changes after every write; `todayKey` changes at midnight.
  }, [db, version, todayKey]);
}
