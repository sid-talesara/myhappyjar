import React, { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { JarRepository, NoteRepository, RevealRepository, toDateKey, type RevealReasonKey } from '@myhappyjar/core';
import { notifyDataChanged } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { NotYet } from './components/NotYet';
import { Opening } from './components/Opening';
import { Question } from './components/Question';
import { waitingFor } from './waiting';

/** Early opening: the jar asks what is needed, and a few notes that suit it roll out. */
export function PeekScreen() {
  const db = useDb();
  const router = useRouter();
  const [{ jar, notes, reveals, waiting, hasToday }] = useState(() => {
    const todayKey = toDateKey(new Date());
    const current = new JarRepository(db).openYear(new Date().getFullYear());
    const kept = new NoteRepository(db);
    const repo = new RevealRepository(db);
    const all = kept.listByJar(current.id);
    return {
      jar: current,
      notes: all,
      reveals: repo,
      hasToday: Boolean(kept.getByDateKey(todayKey)),
      waiting: waitingFor({
        year: current.year,
        count: all.length,
        ...repo.allowance(current.id),
        readyOn: repo.readyOn(current.id),
        todayKey,
      }),
    };
  });
  const reason = useRef<RevealReasonKey>('unasked');
  const offer = () => reveals.offer(jar.id, 3, reason.current);

  return (
    <Opening
      jar={jar}
      notes={notes}
      ask={(tip) =>
        waiting ? (
          <NotYet
            waiting={waiting}
            onWrite={hasToday ? undefined : () => router.replace('/add-note')}
            onBack={() => router.back()}
          />
        ) : (
          <Question
            onAnswer={(answer, greeting) => {
              reason.current = answer;
              tip(offer(), greeting);
            }}
          />
        )
      }
      onOpened={(note) => {
        reveals.open(note, reason.current);
        notifyDataChanged();
      }}
      onTipAgain={offer}
      onDone={() => router.back()}
    />
  );
}
