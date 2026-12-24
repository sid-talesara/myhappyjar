import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  JarRepository,
  KeepsakeRepository,
  NoteRepository,
  type Jar,
  type KeepsakeKind,
  type Note,
} from '@myhappyjar/core';
import { Sketch, SketchBox, SketchSheet, Text, colors } from '@myhappyjar/ui';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useDataVersion } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { KEEPSAKES } from '../keepsakes';
import { ShelvedJar } from './ShelvedJar';

interface JarWithNotes {
  jar: Jar;
  notes: Note[];
  keepsakes: KeepsakeKind[];
}

const JARS_PER_ROW = 2;

function rowsOf(jars: JarWithNotes[]): JarWithNotes[][] {
  const rows: JarWithNotes[][] = [];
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
    const keepsakes = new KeepsakeRepository(db);
    keepsakes.sync();
    return repo.list().map((jar) => ({
      jar,
      notes: notes.listByJar(jar.id),
      keepsakes: keepsakes.listByYear(jar.year).map(({ kind }) => kind),
    }));
  }, [db, version]);

  const jarWidth = Math.min(150, (width - 48 - 24) / JARS_PER_ROW - 16);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title="The shelf" subtitle="One jar for every year." />
        {rowsOf(jars).map((row, index) => (
          <View key={index} style={styles.row}>
            <View style={styles.jars}>
              {row.map(({ jar, notes, keepsakes }) => (
                <ShelvedJar
                  key={jar.id}
                  style={styles.slot}
                  year={jar.year}
                  count={notes.length}
                  height={jarWidth * 1.16}
                  keepsakes={keepsakes}
                  open={Boolean(jar.is_completed)}
                  onPress={() =>
                    jar.is_completed
                      ? router.push({ pathname: '/year/[id]', params: { id: String(jar.id) } })
                      : setHint(true)
                  }
                />
              ))}
            </View>
            <SketchBox fill="#D9BE98" line="#8A6A47" lineWidth={1.4} radius={3} seed={index + 3} style={styles.plank} />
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
        <KeepsakesLink onPress={() => router.push('/keepsakes')} />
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

function KeepsakesLink({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Keepsakes">
      <SketchSheet fill={colors.paper} pencil={colors.paperAlt} seed={9} style={styles.keepsakes}>
        <View style={styles.keepsakeWords}>
          <Text variant="body">Keepsakes</Text>
          <Text variant="caption" color={colors.inkMuted}>
            What your jars have collected
          </Text>
        </View>
        {(['first', 'fifty', 'hundred'] as const).map((kind) => (
          <Sketch key={kind} name={KEEPSAKES[kind].drawing} size={32} wash={KEEPSAKES[kind].tint} />
        ))}
      </SketchSheet>
    </Pressable>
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
    height: 15,
    marginTop: -7,
  },
  keepsakes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 16,
    marginBottom: 20,
  },
  keepsakeWords: { flex: 1 },
  labels: { flexDirection: 'row', marginTop: 10 },
});
