import React, { useMemo, useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useRouter } from 'expo-router';
import { calcStreak, groupByMonth, JarRepository, KeepsakeRepository, NoteRepository } from '@myhappyjar/core';
import { Button, Text, colors } from '@myhappyjar/ui';
import { MemoryCard } from '../../components/MemoryCard';
import { ScreenHeader } from '../../components/ScreenHeader';
import { notifyDataChanged, useDataVersion } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { formatMonth } from '../../services/dates';
import { JarStill } from '../jar';
import { useKeepsakeArrival } from '../keepsakes';
import { YearCeremony } from './YearCeremony';

/** A finished year. The first time, its seal is broken by hand. After that it opens to be read. */
export function YearScreen({ jarId }: { jarId: number }) {
  const db = useDb();
  const [{ jar, notes }] = useState(() => ({
    jar: new JarRepository(db).getById(jarId),
    notes: new NoteRepository(db).listByJar(jarId),
  }));
  const [reading, setReading] = useState(!jar?.is_completed || Boolean(jar.opened_at) || notes.length === 0);
  if (reading || !jar) return <Year jarId={jarId} />;
  return (
    <YearCeremony
      jar={jar}
      notes={notes}
      onBroken={() => {
        new JarRepository(db).markOpened(jar.id);
        notifyDataChanged();
      }}
      onRead={() => setReading(true)}
    />
  );
}

/** A year's notes from January to December. */
function Year({ jarId }: { jarId: number }) {
  const db = useDb();
  const version = useDataVersion();
  const router = useRouter();
  const { jar, notes, keepsakes, sections, longest } = useMemo(() => {
    const items = new NoteRepository(db).listByJar(jarId);
    const found = new JarRepository(db).getById(jarId);
    const keepsakeRepo = new KeepsakeRepository(db);
    keepsakeRepo.sync();
    return {
      jar: found,
      keepsakes: found ? keepsakeRepo.listByYear(found.year) : [],
      notes: items,
      longest: calcStreak(items.map((note) => note.date_key)).longestStreak,
      sections: groupByMonth(items)
        .reverse()
        .map((group) => ({ key: group.key, title: formatMonth(group.key), data: [...group.notes].reverse() })),
    };
  }, [db, jarId, version]);

  const seal = jar?.is_completed ? keepsakes.find(({ kind, is_hung }) => kind === 'year' && !is_hung) : undefined;
  useKeepsakeArrival(jar?.year ?? 0, seal ? 'year' : null);

  // A link to a jar that is still filling must not bypass early opening.
  if (!jar || !jar.is_completed) return <Redirect href="/shelf" />;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <SectionList
        sections={sections}
        keyExtractor={(note) => String(note.id)}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            <View style={styles.hero}>
              <View style={styles.heroText}>
                <ScreenHeader
                  title={String(jar.year)}
                  subtitle={`${notes.length} ${notes.length === 1 ? 'moment' : 'moments'} kept`}
                  dismiss="back"
                />
                {longest > 1 && (
                  <Text variant="caption" color={colors.inkMuted}>
                    Longest run: {longest} days
                  </Text>
                )}
              </View>
              <JarStill count={notes.length} height={150} keepsakes={keepsakes.map(({ kind }) => kind)} />
            </View>
            {notes.length > 0 && (
              <Button
                variant="secondary"
                label="Share this jar"
                style={styles.share}
                onPress={() => router.push({ pathname: '/share/jar/[id]', params: { id: String(jarId) } })}
              />
            )}
          </>
        }
        renderSectionHeader={({ section }) => (
          <Text variant="title" style={styles.month} accessibilityRole="header">
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <MemoryCard note={item} />
          </View>
        )}
        ListEmptyComponent={
          <Text variant="body" color={colors.inkMuted}>
            No notes went into this jar.
          </Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 24, paddingBottom: 48 },
  hero: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingBottom: 8 },
  heroText: { flex: 1 },
  share: { marginTop: 10 },
  month: { marginTop: 24, marginBottom: 12 },
  item: { marginBottom: 12 },
});
