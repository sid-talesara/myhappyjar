import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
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
import { IconButton, Sketch, SketchBox, SketchSheet, Text, colors, Press } from '@myhappyjar/ui';
import { useScreenSize } from '../../hooks/useScreenSize';
import { Settle } from '../../components/Settle';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useDataVersion } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { KEEPSAKES } from '../keepsakes';
import { JarStill } from '../jar';
import { ShelvedJar } from './ShelvedJar';

interface JarWithNotes {
  /** Null for the empty jar that is next in line. */
  jar: Jar | null;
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
  const { width } = useScreenSize();

  const jars = useMemo(() => {
    const repo = new JarRepository(db);
    repo.openYear(new Date().getFullYear());
    const notes = new NoteRepository(db);
    const keepsakes = new KeepsakeRepository(db);
    keepsakes.sync();
    const next: JarWithNotes = { jar: null, notes: [], keepsakes: [] };
    const filled = repo.list().map((jar) => ({
      jar,
      notes: notes.listByJar(jar.id),
      keepsakes: keepsakes.listByYear(jar.year).map(({ kind }) => kind),
    }));
    return [next, ...filled];
  }, [db, version]);

  const thisYear = new Date().getFullYear();
  const jarWidth = Math.min(150, (width - 48 - 24) / JARS_PER_ROW - 16);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader
          title="The shelf"
          subtitle="One jar for every year."
          action={
            <IconButton
              icon="gear"
              onPress={() => router.push('/settings')}
              accessibilityRole="button"
              accessibilityLabel="Settings"
            />
          }
        />
        {rowsOf(jars).map((row, index) => (
          <Settle key={index} order={index} style={styles.row}>
            <View style={styles.jars}>
              {row.map(({ jar, notes, keepsakes }) =>
                jar === null ? (
                  <View key="next" style={[styles.slot, styles.next]}>
                    <JarStill count={0} height={jarWidth * 1.16} />
                  </View>
                ) : (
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
                        : undefined
                    }
                  />
                ),
              )}
            </View>
            <SketchBox fill="#D9BE98" line="#8A6A47" lineWidth={1.4} radius={3} seed={index + 3} style={styles.plank} />
            <View style={styles.labels}>
              {row.map(({ jar, notes }) => (
                <View key={jar?.id ?? 'next'} style={styles.slot}>
                  <Text variant="title" color={jar ? colors.ink : colors.inkMuted}>
                    {jar?.year ?? thisYear + 1}
                  </Text>
                  <Text variant="caption" color={jar ? colors.ink : colors.inkMuted}>
                    {jar ? `${notes.length} ${notes.length === 1 ? 'moment' : 'moments'}` : 'Waiting its turn'}
                  </Text>
                  <Text variant="caption" color={jar?.is_completed ? colors.accentWarm : colors.inkMuted}>
                    {!jar
                      ? 'Starts January 1'
                      : !jar.is_completed
                        ? 'Filling until December 31'
                        : jar.opened_at || notes.length === 0
                          ? 'Open to read'
                          : 'Break the seal'}
                  </Text>
                </View>
              ))}
            </View>
          </Settle>
        ))}
        <KeepsakesLink onPress={() => router.push('/keepsakes')} />
      </ScrollView>
    </SafeAreaView>
  );
}

function KeepsakesLink({ onPress }: { onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel="Keepsakes">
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
    </Press>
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
  next: { opacity: 0.38 },
  labels: { flexDirection: 'row', marginTop: 10 },
});
