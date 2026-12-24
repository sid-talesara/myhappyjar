import React, { useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { JarRepository, memoryOfTheDay, openMemoryOfTheDay, toDateKey } from '@myhappyjar/core';
import { notifyDataChanged } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { Opening } from './components/Opening';

/** The one old note that slipped out today, to unfold. */
export function MemoryScreen() {
  const db = useDb();
  const router = useRouter();
  const [{ note, jar, todayKey }] = useState(() => {
    const key = toDateKey(new Date());
    const memory = memoryOfTheDay(db, key);
    return {
      todayKey: key,
      note: memory?.note ?? null,
      jar: memory && new JarRepository(db).getById(memory.note.jar_id),
    };
  });
  const [notes] = useState(() => (note ? [note] : []));

  if (!note || !jar) return <Redirect href="/jar" />;
  return (
    <Opening
      jar={jar}
      notes={notes}
      offered={notes}
      alone
      onOpened={() => {
        openMemoryOfTheDay(db, note, todayKey);
        notifyDataChanged();
      }}
      onDone={() => router.back()}
    />
  );
}
