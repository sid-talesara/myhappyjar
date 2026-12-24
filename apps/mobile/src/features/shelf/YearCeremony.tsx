import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ExpoHaptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { NOTE_COLORS, PreferencesRepository, type Jar, type Note, type NoteColorEnum } from '@myhappyjar/core';
import { Button, IconButton, Text } from '@myhappyjar/ui';
import { Written } from '../../components/Written';
import { useDb } from '../../providers/DbProvider';
import { hapticsImpact } from '../../services/haptics';
import { playSound } from '../../services/sound';
import { CHALK, QUIET_CHALK } from '../../theme/lamp';
import { MOODS } from '../add-note/moods';
import { FoldedNote, JarCanvas, NamePicture, noteLooks, type JarPainter } from '../jar';
import { BreakingSeal } from './BreakingSeal';
import { poured, sealedLayout, tally, YEAR_BEATS, yearView } from './yearOpening';

const SHAPE = 46;
const SEAL = 116;
/** The scene is told about notes leaving the jar this many at a time. */
const HANDFUL = 4;

interface YearCeremonyProps {
  jar: Jar;
  notes: Note[];
  /** The user wants to read the year now. */
  onRead: () => void;
  /** The seal is broken, and stays broken. */
  onBroken: () => void;
}

/** The finished year is opened by hand: the seal, everything pouring out, and how the year felt. */
export function YearCeremony({ jar, notes, onRead, onBroken }: YearCeremonyProps) {
  const db = useDb();
  const router = useRouter();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [preferences] = useState(() => new PreferencesRepository(db).get());
  const stage = useMemo(() => ({ width: window.width, height: window.height }), [window.width, window.height]);
  const [painter, setPainter] = useState<JarPainter | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [broken, setBroken] = useState(false);
  const [sorted, setSorted] = useState(false);
  const brokenAt = useRef<number | null>(null);
  const still = reducedMotion || unavailable;

  const moods = useMemo(() => tally(notes, NOTE_COLORS), [notes]);
  const feel = (style: ExpoHaptics.ImpactFeedbackStyle) =>
    void hapticsImpact(style, Boolean(preferences?.haptics_enabled));

  useEffect(() => {
    if (!painter) return;
    const { scene } = painter;
    const looks = noteLooks(notes);
    scene.setYear(jar.year);
    scene.setNotes(looks);
    let clock = 0;
    let gone = 0;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      clock += Math.min(1 / 20, Math.max(0, now - last) / 1000);
      last = now;
      if (brokenAt.current === -1) brokenAt.current = clock;
      const since = brokenAt.current === null ? null : still ? YEAR_BEATS.sorted : clock - brokenAt.current;
      const out = since === null ? 0 : poured(looks.length, since);
      if (out >= gone + HANDFUL || (out === looks.length && gone < out)) {
        gone = out;
        // The top of the pile leaves first.
        scene.setNotes(
          looks,
          Array.from({ length: gone }, (_, i) => looks.length - 1 - i),
        );
      }
      painter.paint(yearView(stage, clock, since));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [painter, notes, jar.year, stage, still]);

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const breakSeal = () => {
    if (broken) return;
    setBroken(true);
    brokenAt.current = -1;
    onBroken();
    playSound('crease3');
    playSound('seal', 0.5);
    feel(ExpoHaptics.ImpactFeedbackStyle.Heavy);
    if (still) {
      setSorted(true);
      return;
    }
    const at = (seconds: number, run: () => void) => timers.current.push(setTimeout(run, seconds * 1000));
    at(YEAR_BEATS.lid, () => playSound('lidOff'));
    for (let t = YEAR_BEATS.pour + 0.25; t < YEAR_BEATS.empty; t += 0.24) {
      at(t, () => {
        playSound('pile', 0.75);
        feel(ExpoHaptics.ImpactFeedbackStyle.Light);
      });
    }
    at(YEAR_BEATS.sort, () => playSound('slide'));
    at(YEAR_BEATS.sort + 0.5, () => playSound('slide', 0.6));
    at(YEAR_BEATS.sorted, () => setSorted(true));
  };

  const sealed = sealedLayout(stage);
  const strongest = [...moods].sort((a, b) => b.count - a.count).filter(({ count }) => count > 0);
  const name = ({ color }: { color: NoteColorEnum }) => MOODS[color].name.toLowerCase();
  const summary =
    strongest.length > 1
      ? `Mostly ${name(strongest[0])}, and often ${name(strongest[1])}.`
      : `${MOODS[strongest[0]?.color ?? 'cream'].name}, all of it.`;

  // Columns stand on one line, with room above for the words and below for the names.
  const floor = stage.height * 0.74;
  const tallest = Math.max(1, ...moods.map(({ shapes }) => shapes));
  const step = Math.min(30, (floor - insets.top - 230) / tallest);
  const column = (index: number) => ((index + 0.5) / moods.length) * (stage.width - 24) + 12;

  let order = 0;
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <NamePicture
        key={painter ? 'ready' : 'waiting'}
        name={preferences?.owner_name ?? null}
        onReady={(picture) => painter?.scene.setName(picture)}
      />
      {!unavailable && <JarCanvas onReady={setPainter} onUnavailable={() => setUnavailable(true)} />}

      {broken &&
        moods.flatMap(({ color, shapes }, index) =>
          Array.from({ length: shapes }, (_, i) => (
            <PouredNote
              key={`${color}${i}`}
              mood={color}
              // Moods come out mixed.
              order={((order++ * 17) % 43) / 43}
              seed={index * 50 + i}
              stage={stage}
              column={{ x: column(index), y: floor - i * step }}
              still={still}
            />
          )),
        )}

      {!broken && (
        <Animated.View exiting={FadeOut.duration(200)} style={[styles.words, { top: insets.top + 60 }]}>
          <Written color={CHALK} delay={500}>{`${jar.year} is full.\nBreak the seal.`}</Written>
        </Animated.View>
      )}
      <View
        style={{
          position: 'absolute',
          left: sealed.centerX - SEAL / 2,
          top: sealed.bottom - sealed.height * 0.46 - SEAL / 2,
        }}
        pointerEvents={broken ? 'none' : 'auto'}
      >
        <BreakingSeal size={SEAL} onBreak={breakSeal} />
      </View>

      {sorted && (
        <>
          <Animated.View entering={FadeIn} style={[styles.words, { top: insets.top + 54 }]}>
            <Written color={CHALK}>{`This is how\n${jar.year} felt.`}</Written>
            <Animated.View entering={FadeIn.delay(1300).duration(500)}>
              <Text variant="body" color={QUIET_CHALK} style={styles.centered}>
                {summary}
              </Text>
            </Animated.View>
          </Animated.View>
          {moods.map(({ color, count }, index) => (
            <Animated.View
              key={color}
              entering={FadeIn.delay(index * 90)}
              style={[styles.mood, { left: column(index) - 32, top: floor + SHAPE / 2 + 8 }]}
              accessible
              accessibilityLabel={`${MOODS[color].name}, ${count}`}
            >
              <Text variant="caption" color={count > 0 ? CHALK : QUIET_CHALK}>
                {MOODS[color].name}
              </Text>
              <Text variant="caption" color={QUIET_CHALK}>
                {count}
              </Text>
            </Animated.View>
          ))}
          <Animated.View
            entering={FadeIn.delay(1700).duration(400)}
            style={[styles.actions, { bottom: insets.bottom + 14 }]}
          >
            <Button variant="secondary" size="lg" label={`Read all ${notes.length}`} onPress={onRead} />
            <Button
              variant="ghost"
              label="Put it on the shelf"
              textStyle={styles.quiet}
              onPress={() => {
                playSound('glass');
                // Back to the shelf that is already there, or on to it.
                router.dismissTo('/shelf');
              }}
            />
          </Animated.View>
        </>
      )}

      {!broken && (
        <Animated.View entering={FadeIn.delay(600)} exiting={FadeOut} style={[styles.close, { top: insets.top + 6 }]}>
          <IconButton
            icon="close"
            color={QUIET_CHALK}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Not yet"
          />
        </Animated.View>
      )}
    </View>
  );
}

const chance = (seed: number, salt: number) => {
  const x = Math.sin(seed * 91.7 + salt * 47.3) * 9871.13;
  return x - Math.floor(x);
};

interface PouredNoteProps {
  mood: NoteColorEnum;
  /** When it leaves the jar, from 0 to 1. */
  order: number;
  seed: number;
  stage: { width: number; height: number };
  column: { x: number; y: number };
  still: boolean;
}

/** One of the notes pouring out. It lands in the heap, and then finds its place among its mood. */
function PouredNote({ mood, order, seed, stage, column, still }: PouredNoteProps) {
  const fall = useSharedValue(still ? 1 : 0);
  const sort = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    const { pour, empty, sort: sorting } = YEAR_BEATS;
    fall.value = withDelay(
      (pour + order * (empty - pour - 0.5)) * 1000,
      withTiming(1, { duration: 720, easing: Easing.linear }),
    );
    sort.value = withDelay(
      (sorting + chance(seed, 4) * 0.7) * 1000,
      withTiming(1, { duration: 700, easing: Easing.inOut(Easing.cubic) }),
    );
  }, [fall, order, seed, sort, still]);

  const heap = {
    x: stage.width * (0.12 + 0.76 * chance(seed, 1)),
    y: stage.height * (0.6 + 0.2 * chance(seed, 2)),
  };
  const mouth = { x: stage.width * 0.7, y: stage.height * 0.31 };
  const turn = (chance(seed, 3) - 0.5) * 70;
  const lean = (chance(seed, 5) - 0.5) * 16;
  const style = useAnimatedStyle(() => {
    const t = fall.value;
    const landed = Math.min(1, t / 0.7);
    const hop = t > 0.7 ? Math.sin(((t - 0.7) / 0.3) * Math.PI) * 14 : 0;
    const x = mouth.x + (heap.x - mouth.x) * landed;
    const y = mouth.y + (heap.y - mouth.y) * landed * landed - hop;
    const s = sort.value;
    return {
      opacity: Math.min(1, t * 10),
      transform: [
        { translateX: x + (column.x - x) * s - SHAPE / 2 },
        { translateY: y + (column.y - y) * s - Math.sin(s * Math.PI) * 46 - SHAPE / 2 },
        { rotate: `${turn * t * (1 - s) + (1 - landed) * 200 + lean * s}deg` },
      ],
    };
  });
  return (
    <Animated.View style={[styles.shape, style]} pointerEvents="none">
      <FoldedNote mood={mood} size={SHAPE} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#2C231A', overflow: 'hidden' },
  shape: { position: 'absolute', left: 0, top: 0, width: SHAPE, height: SHAPE },
  words: { position: 'absolute', left: 24, right: 24, gap: 8 },
  centered: { textAlign: 'center' },
  mood: { position: 'absolute', width: 64, alignItems: 'center' },
  actions: { position: 'absolute', left: 24, right: 24, gap: 2 },
  quiet: { color: QUIET_CHALK, fontSize: 15 },
  close: { position: 'absolute', right: 10 },
});
