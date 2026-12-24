import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { JarRepository, NoteRepository, RevealRepository } from '@myhappyjar/core';
import { Button, colors, type DrawingName } from '@myhappyjar/ui';
import { EmptyDrawing } from '../../components/EmptyDrawing';
import { ScreenHeader } from '../../components/ScreenHeader';
import { notifyDataChanged } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { Opening } from './components/Opening';

/** Early opening: a few notes roll out of the jar, and the user unfolds the ones they want. */
export function PeekScreen() {
  const db = useDb();
  const router = useRouter();
  const { jar, notes, reveals, waiting } = useMemo(() => {
    const current = new JarRepository(db).openYear(new Date().getFullYear());
    const repo = new RevealRepository(db);
    return {
      jar: current,
      notes: new NoteRepository(db).listByJar(current.id),
      reveals: repo,
      waiting: waitingMessage(repo.allowance(current.id), repo.hasEligible(current.id), current.year),
    };
  }, [db]);
  const [offered] = useState(() => (waiting ? [] : reveals.offer(jar.id)));

  if (waiting) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.content}>
          <ScreenHeader title={waiting.title} subtitle={waiting.body} dismiss="close" spoken />
          <EmptyDrawing name={waiting.drawing} />
          <Button label="Back to my jar" variant="secondary" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <Opening
      jar={jar}
      notes={notes}
      offered={offered}
      onOpened={(note) => {
        reveals.open(note);
        notifyDataChanged();
      }}
      onTipAgain={() => reveals.offer(jar.id)}
      onDone={() => router.back()}
    />
  );
}

function waitingMessage(
  { used, cap }: { used: number; cap: number },
  hasEligible: boolean,
  year: number,
): { title: string; body: string; drawing: DrawingName } | null {
  if (cap === 0) {
    return {
      title: 'Your jar is still young.',
      body: 'Once it holds five notes, you can open a little of it.',
      drawing: 'sproutJar',
    };
  }
  if (used >= cap) {
    return {
      title: 'That’s all for now.',
      body: `You’ve opened everything your jar can share so far. A little more becomes available as it fills, and all of it on January 1, ${year + 1}.`,
      drawing: 'restingJar',
    };
  }
  if (!hasEligible) {
    return {
      title: 'Give it a few days.',
      body: 'Notes rest in the jar for a week before they can resurface.',
      drawing: 'restingJar',
    };
  }
  return null;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 24, paddingBottom: 32 },
});
