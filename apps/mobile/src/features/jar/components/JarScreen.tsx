import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { IconButton, Press, SketchSheet, Text, useTheme } from '@myhappyjar/ui';
import { useScreenSize } from '../../../hooks/useScreenSize';
import { Settle } from '../../../components/Settle';
import { Written } from '../../../components/Written';
import { arrived } from '../../../services/arrival';
import { useJarScreen } from '../hooks/useJarScreen';
import { HEADER_HEIGHT, homeJarLayout, reportHomeJar } from '../layout';
import { useKeepsakeArrival } from '../../keepsakes';
import { LiveJar } from './LiveJar';
import { SlippedNote } from './SlippedNote';
import { TodaysPaper } from './TodaysPaper';

function dayOfYear(date: Date): number {
  const start = Date.UTC(date.getFullYear(), 0, 1);
  return (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86_400_000 + 1;
}

/** The first count at which the jar has something to share early. */
const EARLY_OPENING_FROM = 5;
const TIGHT_HEIGHT = 560;
/** Below this, the title reaches the share button. */
const NARROW_WIDTH = 350;

export function JarScreen() {
  const router = useRouter();
  const window = useScreenSize();
  const insets = useSafeAreaInsets();
  const { colors, spacing } = useTheme();
  const { jar, notes, todayNote, owner, keepsakes, newKeepsake, fullJar, slipped } = useJarScreen();
  useKeepsakeArrival(jar.year, newKeepsake);

  // Short screens and large text would otherwise leave the jar hardly any room.
  const { fontScale } = useWindowDimensions();
  const tight = (window.height - insets.top - insets.bottom) / Math.min(1.5, Math.max(1, fontScale)) < TIGHT_HEIGHT;
  const narrow = window.width < NARROW_WIDTH;

  const canOpen = notes.length >= EARLY_OPENING_FROM;
  const openEarly = useCallback(() => router.push('/peek'), [router]);
  const write = useCallback(() => router.push('/add-note'), [router]);

  const openMemory = useCallback(() => router.push('/memory'), [router]);
  const openSettings = useCallback(() => router.push('/settings'), [router]);
  const openKeepsakes = useCallback(() => router.push('/keepsakes'), [router]);
  const shareJar = () => router.push({ pathname: '/share/jar/[id]', params: { id: String(jar.id) } });

  // Tapping the glass makes the jar say when it opens, for a moment.
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    if (!asked) return;
    const timer = setTimeout(() => setAsked(0), 4200);
    return () => clearTimeout(timer);
  }, [asked]);

  const openFullJar = () => {
    if (fullJar) router.push({ pathname: '/year/[id]', params: { id: String(fullJar.id) } });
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
        </View>
        <Settle key={todayNote ? 'kept' : 'asking'}>
          <Text variant="voice" style={styles.question} accessibilityRole="header">
            {todayNote ? 'Today is\nin the jar.' : 'What made you\nsmile today?'}
          </Text>
        </Settle>
        {/* After the title, whose text would otherwise lie over it on phones and take its touches. */}
        {notes.length > 0 && (
          <IconButton
            icon="share"
            onPress={shareJar}
            accessibilityRole="button"
            accessibilityLabel="Share a picture of your jar"
            style={narrow ? { ...styles.share, ...styles.shareAbove } : styles.share}
          />
        )}
      </View>

      <View style={styles.jarArea}>
        <LiveJar
          notes={notes}
          year={jar.year}
          owner={owner}
          keepsakes={keepsakes}
          onKeepsake={openKeepsakes}
          onTag={openSettings}
          onPress={() => setAsked((times) => times + 1)}
          onOpen={openEarly}
          overhead={HEADER_HEIGHT}
          accessibilityHint="Says when the jar opens"
          onPlaced={reportHomeJar}
          onShown={() => arrived(homeJarLayout(window.width, window.height, insets))}
        />
        {slipped && <SlippedNote key={slipped.id} note={slipped} onPress={openMemory} />}
      </View>

      <Press
        onPress={slipped ? openMemory : openEarly}
        disabled={!slipped && !canOpen}
        style={styles.progress}
        accessibilityRole={slipped || canOpen ? 'button' : 'text'}
        accessibilityHint={slipped ? 'Opens an old note' : canOpen ? 'Opens a little of your jar' : undefined}
      >
        {asked > 0 ? (
          <Written variant="handwritten">{`All of it opens on January 1, ${jar.year + 1}.`}</Written>
        ) : (
          !(tight && slipped) && (
            <Text variant="caption" color={colors.inkMuted} style={styles.center}>
              {notes.length === 0
                ? 'Your jar is ready for its first note.'
                : `${notes.length} ${notes.length === 1 ? 'moment' : 'moments'} kept, day ${dayOfYear(now)} of ${daysInYear}`}
            </Text>
          )
        )}
        {(slipped || (canOpen && !tight)) && (
          <Text variant="caption" style={styles.center}>
            {slipped ? 'An old one slipped out' : 'Pull the lid to open a little'}
          </Text>
        )}
      </Press>

      <View style={[styles.actions, { paddingHorizontal: spacing.xl }]}>
        {fullJar && (
          <Press onPress={openFullJar} accessibilityRole="button">
            <SketchSheet
              fill={colors.paper}
              pencil={colors.paperAlt}
              seed={5}
              style={[styles.opened, tight && styles.openedTight]}
            >
              <Text variant="body">Your {fullJar.year} jar is full.</Text>
              <Text variant="caption" color={colors.accentWarm}>
                Break the seal
              </Text>
            </SketchSheet>
          </Press>
        )}
        <TodaysPaper note={todayNote} onPress={write} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // Room for two lines either way, so the jar does not move when the title changes.
  header: {
    paddingTop: 12,
    gap: 4,
    minHeight: HEADER_HEIGHT,
    zIndex: 1,
    pointerEvents: 'box-none',
  },
  share: { position: 'absolute', right: 14, top: 42 },
  shareAbove: { top: 2 },
  question: { fontSize: 32, lineHeight: 44 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 24,
  },
  jarArea: { flex: 1 },
  progress: { marginTop: 4, marginBottom: 12, minHeight: 44, justifyContent: 'center' },
  center: { textAlign: 'center' },
  actions: { gap: 4, paddingBottom: 14 },
  opened: { padding: 18, marginBottom: 8 },
  openedTight: {
    paddingVertical: 10,
    marginBottom: 2,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
