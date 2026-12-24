import React from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Button, Sketch, SketchSheet, Text, useTheme } from '@myhappyjar/ui';
import { PreferencesRepository } from '@myhappyjar/core';
import { useDb } from '../../../providers/DbProvider';
import { notifyDataChanged } from '../../../db/changes';
import { useJarScreen } from '../hooks/useJarScreen';
import { reportHomeJar } from '../layout';
import { LiveJar } from './LiveJar';

function dayOfYear(date: Date): number {
  const start = Date.UTC(date.getFullYear(), 0, 1);
  return (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86_400_000 + 1;
}

/** The first count at which the jar has something to share early. */
const EARLY_OPENING_FROM = 5;

export function JarScreen() {
  const db = useDb();
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const { jar, notes, todayNote, streak, owner, newlyOpenedJar } = useJarScreen();

  const explainJar = () =>
    Alert.alert(
      'Your jar is still filling',
      `It opens in full on January 1, ${jar.year + 1}. Until then you can open a little of it, whenever you need to.`,
      [
        { text: 'Keep it closed', style: 'cancel' },
        { text: 'Open a little', onPress: () => router.push('/peek') },
      ],
    );

  const openLastYear = () => {
    if (!newlyOpenedJar) return;
    new PreferencesRepository(db).update({ last_opened_jar_year: newlyOpenedJar.year });
    router.push({ pathname: '/year/[id]', params: { id: String(newlyOpenedJar.id) } });
    notifyDataChanged();
  };

  const now = new Date();
  const daysInYear = dayOfYear(new Date(now.getFullYear(), 11, 31));

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={[styles.header, { paddingHorizontal: spacing.xl }]}>
        <View style={styles.headerRow}>
          <Text variant="caption" color={colors.inkMuted}>
            {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </Text>
          {streak > 1 && (
            <View style={styles.streak} accessible accessibilityLabel={`${streak} days in a row`}>
              <Sketch name="flame" size={20} wash={colors.accentSoft} />
              <Text variant="caption">{streak} days</Text>
            </View>
          )}
        </View>
        <Text variant="voice" style={styles.question} accessibilityRole="header">
          {todayNote ? 'Today is\nin the jar.' : 'What made you\nsmile today?'}
        </Text>
      </View>

      <View style={styles.jarArea}>
        <LiveJar
          notes={notes}
          year={jar.year}
          owner={owner}
          onPress={explainJar}
          accessibilityHint="Explains when the jar opens"
          onPlaced={reportHomeJar}
        />
      </View>

      <Text variant="caption" color={colors.inkMuted} style={styles.progress}>
        {notes.length === 0
          ? 'Your jar is ready for its first note.'
          : `${notes.length} ${notes.length === 1 ? 'moment' : 'moments'} kept, day ${dayOfYear(now)} of ${daysInYear}`}
      </Text>

      <View style={[styles.actions, { paddingHorizontal: spacing.xl }]}>
        {newlyOpenedJar && (
          <Pressable onPress={openLastYear} accessibilityRole="button">
            <SketchSheet fill={colors.paper} pencil={colors.paperAlt} seed={5} style={styles.opened}>
              <Text variant="body">Your {newlyOpenedJar.year} jar is open.</Text>
              <Text variant="caption" color={colors.accentWarm}>
                Read all {newlyOpenedJar.note_count} moments
              </Text>
            </SketchSheet>
          </Pressable>
        )}
        <Button
          size="lg"
          variant={todayNote ? 'secondary' : 'primary'}
          label={todayNote ? 'Edit today’s note' : 'Add today’s note'}
          onPress={() => router.push('/add-note')}
        />
        {notes.length >= EARLY_OPENING_FROM && (
          <Button variant="ghost" label="Open a little of my jar" onPress={() => router.push('/peek')} />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // Room for two lines either way, so the jar does not move when the title changes.
  header: { paddingTop: 12, gap: 4, minHeight: 128 },
  question: { fontSize: 32, lineHeight: 44 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 24 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  jarArea: { flex: 1 },
  progress: { textAlign: 'center', marginTop: 4, marginBottom: 14 },
  actions: { gap: 4, paddingBottom: 10 },
  opened: { padding: 18, marginBottom: 8 },
});
