import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ExpoHaptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import {
  describeAge,
  KeepsakeRepository,
  PreferencesRepository,
  promptById,
  toDateKey,
  type Jar,
  type Note,
} from '@myhappyjar/core';
import { Button, IconButton, Sketch, SketchSheet, Text, colors, fontFamilies } from '@myhappyjar/ui';
import { NotePage } from '../../../components/NotePage';
import { PhotoPrint } from '../../../components/PhotoPrint';
import { VoicePlayer } from '../../../components/VoicePlayer';
import { Written } from '../../../components/Written';
import { stickerFor } from '../../../components/stickers';
import { takeNoteOut } from '../../../components/takeNoteOut';
import { useDb } from '../../../providers/DbProvider';
import { formatDate } from '../../../services/dates';
import { hapticsImpact } from '../../../services/haptics';
import { deleteTemporary } from '../../../services/media';
import { photographPage } from '../../../services/photograph';
import { CHALK, QUIET_CHALK } from '../../../theme/lamp';
import { JarCanvas, NamePicture, homeJarLayout, noteLooks, type JarNote, type JarPainter } from '../../jar';
import { JarOpening, mouthOf, pouring, type OpeningEvent, type OpeningStep } from '../opening';
import { RolledNote } from './RolledNote';

const NUMBERS = ['', 'One', 'Two', 'Three'];

/** Where the notes come to rest, as shares of the width and points up or down. */
const PLACES: Record<number, [x: number, y: number][]> = {
  1: [[0.5, 0]],
  2: [
    [0.7, -6],
    [0.32, 10],
  ],
  3: [
    [0.79, -8],
    [0.5, 20],
    [0.21, 0],
  ],
};

interface OpeningProps {
  jar: Jar;
  /** Every note in the jar, in the order they went in. */
  notes: JarNote[];
  /** One note that has already slipped out by itself. Without it, the jar asks and tips. */
  slipped?: Note;
  /** What the jar says while it is open. It ends with calling `tip`, unless nothing can come out yet. */
  ask?: (tip: (offered: Note[], greeting: string | null) => void) => React.ReactNode;
  /** A note is open. This is when it counts. */
  onOpened: (note: Note) => void;
  /** Asks the jar for more, once everything on the table is read. An empty answer means not today. */
  onTipAgain?: () => Note[];
  onDone: () => void;
}

/** The jar asks, tips, a few notes roll out, and the user pulls one open to read it. */
export function Opening({ jar, notes, slipped, ask, onOpened, onTipAgain, onDone }: OpeningProps) {
  const alone = Boolean(slipped);
  const db = useDb();
  const router = useRouter();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [preferences] = useState(() => new PreferencesRepository(db).get());

  const [painter, setPainter] = useState<JarPainter | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [step, setStep] = useState<OpeningStep>(alone ? 'unfolding' : 'asking');
  const [table, setTable] = useState<Note[]>(slipped ? [slipped] : []);
  const [read, setRead] = useState<number[]>([]);
  const [picked, setPicked] = useState<Note | null>(slipped ?? null);
  const [poured, setPoured] = useState(false);
  const [greeting, setGreeting] = useState<string | null>(null);
  /** The page is flat, and the real one has taken over from the drawn one. */
  const [flat, setFlat] = useState(false);
  const page = useRef<View>(null);
  const copy = useRef<View>(null);
  const picture = useRef<string | null>(null);

  const feel = useCallback(
    (style: ExpoHaptics.ImpactFeedbackStyle) => void hapticsImpact(style, Boolean(preferences?.haptics_enabled)),
    [preferences],
  );

  const stage = useMemo(
    () => ({ width: window.width, height: window.height, home: homeJarLayout(window.width, window.height, insets) }),
    [window.width, window.height, insets.top, insets.bottom],
  );
  const respond = useRef<(event: OpeningEvent) => void>(() => {});
  const still = reducedMotion || unavailable;
  const show = useMemo(
    () => new JarOpening(stage, (event) => respond.current(event), { alone, still }),
    // A phone that cannot draw the scene shows the notes without it.
    [unavailable],
  );

  respond.current = (event) => {
    const { Light, Soft } = ExpoHaptics.ImpactFeedbackStyle;
    switch (event) {
      case 'poured':
        feel(Soft);
        setPoured(true);
        // They land one after another.
        table.forEach((_, i) => setTimeout(() => feel(Light), 340 + i * 190));
        break;
      case 'settled':
        feel(Soft);
        setStep('choosing');
        break;
      case 'grabbed':
        feel(Soft);
        break;
      case 'crease-opened':
        feel(Light);
        break;
      case 'unfolded':
        setStep('reading');
        if (picked) {
          setRead((ids) => [...ids, picked.id]);
          onOpened(picked);
        }
        break;
      case 'flat':
        setFlat(true);
        break;
    }
  };

  useEffect(() => {
    if (!unavailable) return;
    if (alone) show.take();
    else if (step !== 'asking') tip(table);
  }, [unavailable]);

  useEffect(() => {
    if (!painter) return;
    const { scene } = painter;
    scene.setYear(jar.year);
    scene.setKeepsakes(
      new KeepsakeRepository(db)
        .listByYear(jar.year)
        .filter(({ is_hung }) => is_hung)
        .map(({ kind }) => kind),
    );
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      show.advance(Math.min(1 / 20, Math.max(0, now - last) / 1000));
      last = now;
      const moment = show.moment();
      if (moment) scene.setRitualMoment(moment);
      painter.paint(show.view());
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [painter, show, jar.year]);

  // The notes on the table are not in the jar.
  useEffect(() => {
    if (!painter) return;
    const out = poured || alone ? table.map(({ id }) => notes.findIndex((note) => note.id === id)) : [];
    painter.scene.setNotes(noteLooks(notes), out);
  }, [painter, notes, table, poured, alone]);

  // The picked page is laid out where it will be read, photographed, and handed to the scene folded.
  useEffect(() => {
    if (!picked || !painter) return;
    let current = true;
    const prepare = async () => {
      const [from, photo] = await Promise.all([
        new Promise<{ x: number; y: number; width: number; height: number }>((resolve) =>
          requestAnimationFrame(() =>
            page.current?.measureInWindow((x, y, width, height) => resolve({ x, y, width, height })),
          ),
        ),
        photographPage(copy),
      ]);
      if (!current) {
        deleteTemporary(photo?.file ?? null);
        return;
      }
      picture.current = photo?.file ?? null;
      if (photo) {
        try {
          painter.scene.setWriting(photo.source);
        } catch {
          // The paper is drawn with plain ruled lines instead.
        }
      }
      const index = Math.max(
        0,
        notes.findIndex(({ id }) => id === picked.id),
      );
      painter.scene.startRitual({ index, look: noteLooks([picked])[0], from, inPlace: true });
      show.take();
    };
    // The folded note flies to the middle first, and the scene takes over there.
    const timer = setTimeout(() => void prepare(), still || alone ? 60 : 200);
    return () => {
      current = false;
      clearTimeout(timer);
      deleteTemporary(picture.current);
      picture.current = null;
    };
  }, [picked, painter]);

  const tip = (next: Note[]) => {
    setTable(next);
    setPoured(still);
    setStep(still ? 'choosing' : 'tipping');
    show.tip();
  };

  const pick = (note: Note) => {
    feel(ExpoHaptics.ImpactFeedbackStyle.Light);
    setPicked(note);
    setStep('unfolding');
    if (unavailable) show.take();
  };

  const left = table.filter(({ id }) => !read.includes(id));
  const [more, setMore] = useState<Note[]>([]);
  useEffect(() => {
    if (flat && left.length === 0) setMore(onTipAgain?.() ?? []);
  }, [flat]);

  const another = () => {
    setFlat(false);
    setPicked(null);
    painter?.scene.endRitual();
    if (left.length > 0) {
      show.chooseAgain();
      setStep('choosing');
      return;
    }
    setGreeting(null);
    tip(more);
  };

  const hand = useMemo(() => {
    const drag = Gesture.Pan()
      .runOnJS(true)
      .minDistance(4)
      .onStart(() => show.grab())
      .onUpdate((event) => show.drag(event.translationX, event.translationY))
      .onFinalize((event) => show.release(event.velocityX, event.velocityY));
    const tap = Gesture.Tap()
      .runOnJS(true)
      .onEnd((_event, success) => {
        if (success) show.tap();
      });
    return Gesture.Exclusive(drag, tap);
  }, [show]);

  const greeted = greeting && read.length === 0;
  const line =
    greeted && (step === 'tipping' || step === 'choosing')
      ? `${greeting}\n${table.length === 1 ? 'This one’s for you.' : 'Pick one.'}`
      : step === 'choosing'
        ? read.length > 0 && left.length < table.length
          ? 'Which one next?'
          : table.length === 1
            ? 'One rolled out.\nIt’s yours.'
            : `${NUMBERS[table.length]} rolled out.\nPick one.`
        : step === 'unfolding'
          ? 'Pull it open.'
          : null;
  useEffect(() => {
    if (line) AccessibilityInfo.announceForAccessibility(line.replace('\n', ' '));
  }, [line]);

  const shown = useSharedValue(0);
  useEffect(() => {
    shown.value = withTiming(flat ? 1 : 0, { duration: flat ? 60 : 180 });
  }, [flat, shown]);
  const reading = useAnimatedStyle(() => ({ opacity: shown.value }));

  const mouth = mouthOf(pouring(stage));
  const hold = { x: stage.width / 2, y: stage.height * 0.3 };
  const places = PLACES[table.length] ?? PLACES[1];
  const pageWidth = Math.min(stage.width - 44, 460);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <NamePicture
        name={preferences?.owner_name ?? null}
        onReady={(source) => painter?.scene.setName(source)}
        key={painter ? 'ready' : 'waiting'}
      />
      {/* Lies under the scene, only to be photographed. */}
      {picked && (
        <View style={{ position: 'absolute', left: 0, top: 0, width: pageWidth }} aria-hidden>
          <NotePage ref={copy} text={picked.text} color={picked.color} />
        </View>
      )}
      <GestureDetector gesture={hand}>
        <View
          style={[StyleSheet.absoluteFill, unavailable && styles.table]}
          collapsable={false}
          testID="opening"
          accessible={step === 'unfolding'}
          accessibilityRole="button"
          accessibilityLabel="Unfold the note"
          onAccessibilityTap={() => show.tap()}
        >
          {!unavailable && <JarCanvas onReady={setPainter} onUnavailable={() => setUnavailable(true)} />}
        </View>
      </GestureDetector>

      {poured &&
        !alone &&
        table.map((note, order) =>
          read.includes(note.id) && picked?.id !== note.id ? null : (
            <RolledNote
              key={note.id}
              mood={note.color}
              order={order}
              mouth={mouth}
              rest={{ x: places[order][0] * stage.width, y: stage.height * 0.65 + places[order][1] }}
              hold={hold}
              state={
                !picked ? (step === 'choosing' ? 'waiting' : 'rolling') : picked.id === note.id ? 'picked' : 'left'
              }
              onPick={() => pick(note)}
            />
          ),
        )}

      {step === 'asking' && ask && (
        <Animated.View exiting={FadeOut.duration(260)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {ask((next, words) => {
            feel(ExpoHaptics.ImpactFeedbackStyle.Light);
            setGreeting(words);
            tip(next);
          })}
        </Animated.View>
      )}

      {line && (
        <Animated.View
          key={line}
          exiting={FadeOut.duration(180)}
          style={[styles.line, { top: stage.height * 0.77 }]}
          pointerEvents="none"
        >
          <Written color={CHALK} delay={step === 'unfolding' ? 500 : 80}>
            {line}
          </Written>
        </Animated.View>
      )}

      {picked && (
        <Animated.View
          style={[StyleSheet.absoluteFill, reading]}
          pointerEvents={flat ? 'auto' : 'none'}
          accessibilityElementsHidden={!flat}
          importantForAccessibility={flat ? 'auto' : 'no-hide-descendants'}
        >
          <ScrollView
            contentContainerStyle={{
              paddingTop: insets.top + 56,
              paddingBottom: insets.bottom + 24,
              paddingHorizontal: (stage.width - pageWidth) / 2,
              gap: 18,
              flexGrow: 1,
              justifyContent: 'center',
            }}
            showsVerticalScrollIndicator={false}
          >
            <OpenNote note={picked} pageRef={page} />
            <View style={styles.actions}>
              {flat && (
                <Animated.View entering={FadeIn.delay(500).duration(400)} style={styles.action}>
                  {left.length > 0 && <Button variant="secondary" label="Open another" onPress={another} />}
                  {left.length === 0 && more.length > 0 && (
                    <Button variant="secondary" label="Tip it again" onPress={another} />
                  )}
                  <Button variant="ghost" label="Back into the jar" onPress={onDone} textStyle={styles.quiet} />
                </Animated.View>
              )}
            </View>
          </ScrollView>
        </Animated.View>
      )}

      {flat && picked && (
        <Animated.View entering={FadeIn.delay(700)} style={[styles.takeOut, { top: insets.top + 6 }]}>
          <IconButton
            icon="trash"
            color={QUIET_CHALK}
            onPress={() => takeNoteOut(db, picked, onDone)}
            accessibilityRole="button"
            accessibilityLabel="Take this note out of the jar"
          />
          <IconButton
            icon="share"
            color={QUIET_CHALK}
            onPress={() => router.push({ pathname: '/share/note/[id]', params: { id: String(picked.id) } })}
            accessibilityRole="button"
            accessibilityLabel="Share this note"
          />
        </Animated.View>
      )}
      <Animated.View entering={FadeIn.delay(700)} style={[styles.close, { top: insets.top + 6 }]}>
        <IconButton
          icon="close"
          color={QUIET_CHALK}
          onPress={onDone}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
      </Animated.View>
    </View>
  );
}

/** Everything that was kept with a note, laid out on the dark table. */
function OpenNote({ note, pageRef }: { note: Note; pageRef: React.RefObject<View | null> }) {
  const tags = JSON.parse(note.tags_json) as string[];
  const prompt = promptById(note.prompt_id);
  const sticker = note.emoji ? stickerFor(note.emoji) : undefined;
  return (
    <>
      <View style={styles.when}>
        <Text variant="voice" color={CHALK} accessibilityRole="header">
          {describeAge(note.date_key, toDateKey(new Date()))}
        </Text>
        <Text variant="caption" color={QUIET_CHALK}>
          {formatDate(note.date_key)}
        </Text>
        {prompt && (
          <Text variant="caption" color={QUIET_CHALK} style={styles.prompt}>
            {prompt}
          </Text>
        )}
      </View>
      <View>
        <NotePage ref={pageRef} text={note.text} color={note.color} />
        {(sticker || note.emoji) && (
          <View style={styles.sticker}>
            {sticker ? (
              <Sketch name={sticker.drawing} size={40} wash={sticker.tint} />
            ) : (
              <Text style={styles.emoji}>{note.emoji!}</Text>
            )}
          </View>
        )}
      </View>
      {note.image_uri && <PhotoPrint source={note.image_uri} accessibilityLabel="Photo from this day" />}
      {note.audio_uri && (
        <SketchSheet fill={colors.paper} seed={note.id} style={styles.voice}>
          <VoicePlayer source={note.audio_uri} />
        </SketchSheet>
      )}
      {tags.length > 0 && (
        <Text variant="caption" color={QUIET_CHALK} style={styles.centered}>
          {tags.map((tag) => `#${tag}`).join('  ')}
        </Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  table: { backgroundColor: '#2C231A' },
  line: { position: 'absolute', left: 24, right: 24 },
  close: { position: 'absolute', right: 10 },
  takeOut: { position: 'absolute', left: 10, flexDirection: 'row' },
  when: { alignItems: 'center', gap: 2, paddingHorizontal: 28 },
  prompt: { fontFamily: fontFamilies.serifItalic, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 4 },
  sticker: { position: 'absolute', right: 10, bottom: 8 },
  emoji: { fontSize: 28, lineHeight: 36 },
  voice: { paddingHorizontal: 16, paddingVertical: 8 },
  centered: { textAlign: 'center' },
  // Keeps its room before the buttons come, so that the page does not move.
  actions: { minHeight: 100, marginTop: 8 },
  action: { alignItems: 'center', gap: 4 },
  quiet: { color: QUIET_CHALK, fontSize: 15 },
});
