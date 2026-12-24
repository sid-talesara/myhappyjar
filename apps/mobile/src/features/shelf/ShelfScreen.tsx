import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { JarRepository, NoteRepository, type Jar, type Note } from '@myhappyjar/core';
import { Text, colors } from '@myhappyjar/ui';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useDataVersion } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { JarStill } from '../jar';

interface ShelvedJar {
  jar: Jar;
  notes: Note[];
}

const JARS_PER_ROW = 2;

function rowsOf(jars: ShelvedJar[]): ShelvedJar[][] {
  const rows: ShelvedJar[][] = [];
  for (let i = 0; i < jars.length; i += JARS_PER_ROW) rows.push(jars.slice(i, i + JARS_PER_ROW));
  return rows;
}

export function ShelfScreen() {
  const db = useDb();
  const version = useDataVersion();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [hint, setHint] = useState(false);

  const jars = useMemo(() => {
    const repo = new JarRepository(db);
    repo.openYear(new Date().getFullYear());
    const notes = new NoteRepository(db);
    return repo.list().map((jar) => ({ jar, notes: notes.listByJar(jar.id) }));
  }, [db, version]);

  const jarWidth = Math.min(150, (width - 48 - 24) / JARS_PER_ROW - 16);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title="The shelf" subtitle="One jar for every year." />
        {rowsOf(jars).map((row, index) => (
          <View key={index} style={styles.row}>
            <View style={styles.jars}>
              {row.map(({ jar, notes }) => (
                <Pressable
                  key={jar.id}
                  style={styles.slot}
                  onPress={() =>
                    jar.is_completed
                      ? router.push({ pathname: '/year/[id]', params: { id: String(jar.id) } })
                      : setHint(true)
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`${jar.year} jar, ${notes.length} moments, ${jar.is_completed ? 'open' : 'still filling'}`}
                >
                  <JarStill count={notes.length} height={jarWidth * 1.16} />
                </Pressable>
              ))}
            </View>
            <View style={styles.plank} />
            <View style={styles.labels}>
              {row.map(({ jar, notes }) => (
                <View key={jar.id} style={styles.slot}>
                  <Text variant="title">{jar.year}</Text>
                  <Text variant="caption">
                    {notes.length} {notes.length === 1 ? 'moment' : 'moments'}
                  </Text>
                  <Text variant="caption" color={jar.is_completed ? colors.accentWarm : colors.inkMuted}>
                    {jar.is_completed ? 'Open to read' : 'Still filling'}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ))}
        {(hint || jars.length === 1) && (
          <Text variant="body" color={colors.inkMuted}>
            This year’s jar opens on January 1, {new Date().getFullYear() + 1}. It will stay here, and you can read
            every note in it.
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 24, paddingBottom: 32 },
  row: { marginBottom: 32, marginTop: 8 },
  jars: { flexDirection: 'row' },
  slot: { flex: 1, maxWidth: '50%', alignItems: 'center' },
  // The jar art has a little space under its base; pull the plank up to meet it.
  plank: {
    height: 12,
    marginTop: -6,
    borderRadius: 2,
    backgroundColor: colors.paperAlt,
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(44,35,26,0.18)',
  },
  labels: { flexDirection: 'row', marginTop: 10 },
});
