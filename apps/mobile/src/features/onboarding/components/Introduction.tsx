/**
 * The introduction. There is nothing to read through: the user lights a lamp, turns the jar,
 * writes on its tag, writes a first real note, folds it, drops it in and seals the jar. It
 * ends on Home with that note inside.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Keyboard, KeyboardAvoidingView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeOut,
  SlideInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ExpoHaptics from 'expo-haptics';
import { JarRepository, NoteRepository, PreferencesRepository, type NoteColorEnum } from '@myhappyjar/core';
import { Button, Text, colors } from '@myhappyjar/ui';
import { showSlip } from '../../../components/Slip';
import { Written } from '../../../components/Written';
import { notifyDataChanged } from '../../../db/changes';
import { useDb } from '../../../providers/DbProvider';
import { noteLanded } from '../../../services/feedback';
import { deleteTemporary } from '../../../services/media';
import { photographPage } from '../../../services/photograph';
import { CHALK, QUIET_CHALK } from '../../../theme/lamp';
import { MoodPicker } from '../../add-note/components/MoodPicker';
import { NoteComposer } from '../../add-note/components/NoteComposer';
import { useAddNoteForm } from '../../add-note/hooks/useAddNoteForm';
import { useSaveNote } from '../../add-note/hooks/useSaveNote';
import { hapticsImpact } from '../../../services/haptics';
import { playSound } from '../../../services/sound';
import { JarCanvas, noteLooks, type JarPainter } from '../../jar/components/JarCanvas';
import { NamePicture } from '../../jar/components/NamePicture';
import { JarStill } from '../../jar/components/JarStill';
import { homeJarLayout } from '../../jar/layout';
import { JAR_HEIGHT } from '../../jar/scene/drawing';
import { stageLayout } from '../../jar/scene/JarScene';
import { sealingLayout, JarPerformance, type PerformanceEvent, type Step } from '../performance';
import { LampCord } from './LampCord';
import { JarCircle } from './JarCircle';
import { PaperTag, type TagPlace } from './PaperTag';
import { WaxSeal } from './WaxSeal';

const SEAL = 104;
/** How long the promise stays up after the seal is pressed. A tap moves on sooner. */
const PROMISE_MS = 6400;

/** What the jar says at each step. */
const LINES: Partial<Record<Step, string>> = {
  light: 'It’s dark in here.',
  turn: 'This is your jar.\nCan you find its tag?',
  name: 'Whose jar is it?',
  write: 'What made you\nsmile today?',
  lid: 'Now lift the lid.',
  drop: 'And let it fall in.',
  keep: 'I’ll keep it safe\nuntil the year ends.',
  seal: 'Press the seal.',
};
const CREASES = ['crease1', 'crease2', 'crease3'] as const;
const FOLD_LINES = ['Fold it along the line.', 'Now in from the side.', 'And once more.'];

/** What a tap does, for someone using a screen reader. */
const ACTIONS: Partial<Record<Step, string>> = {
  turn: 'Turn the jar to find its tag',
  fold: 'Fold the paper',
  lid: 'Lift the lid',
  drop: 'Drop the note into the jar',
};

interface IntroductionProps {
  /** The jar has reached its place on Home. */
  onArrive: () => void;
  onSkip: () => void;
  onRestore: () => void;
}

export function Introduction({ onArrive, onSkip, onRestore }: IntroductionProps) {
  const db = useDb();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [{ jar, notes, settings }] = useState(() => ({
    jar: new JarRepository(db).openYear(new Date().getFullYear()),
    notes: new NoteRepository(db),
    settings: new PreferencesRepository(db),
  }));

  const [step, setStep] = useState<Step>('light');
  const [painter, setPainter] = useState<JarPainter | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [name, setName] = useState('');
  const [tiedName, setTiedName] = useState<string | null>(null);
  const [tagPlace, setTagPlace] = useState<TagPlace | null>(null);
  const [returning, setReturning] = useState(false);
  const [creases, setCreases] = useState(0);
  const [folding, setFolding] = useState(false);
  const [sealed, setSealed] = useState(false);
  const [circled, setCircled] = useState(false);
  const saving = useRef(false);
  const page = useRef<View>(null);
  const pictureFile = useRef<string | null>(null);

  const { control, handleSubmit, charCount, setValue, watch } = useAddNoteForm();
  const color = (watch('color') ?? 'cream') as NoteColorEnum;
  const hasWords = (watch('text') ?? '').trim().length > 0;
  const saveNote = useSaveNote({ repository: notes, jarId: jar.id });

  const feel = useCallback(
    (style: ExpoHaptics.ImpactFeedbackStyle) => void hapticsImpact(style, Boolean(settings.get()?.haptics_enabled)),
    [settings],
  );

  const stage = useMemo(
    () => ({
      width: window.width,
      height: window.height,
      home: homeJarLayout(window.width, window.height, insets),
      folding: stageLayout(window),
    }),
    [window.width, window.height, insets.top, insets.bottom],
  );

  const respond = useRef<(event: PerformanceEvent) => void>(() => {});
  const [show] = useState(() => new JarPerformance(stage, reducedMotion, (event) => respond.current(event)));
  useEffect(() => show.resize(stage), [show, stage]);

  const go = useCallback(
    (next: Step) => {
      show.go(next);
      setStep(next);
    },
    [show],
  );

  respond.current = (event) => {
    const { Light, Medium, Soft } = ExpoHaptics.ImpactFeedbackStyle;
    switch (event) {
      case 'tag-found': {
        feel(Light);
        // Let the jar come to rest before the tag comes closer.
        setTimeout(() => {
          const place = painter?.scene.tagPlace(show.view());
          go('name');
          playSound('slide');
          setTagPlace(place ?? { x: stage.width / 2, y: stage.height / 2, unit: 120 });
          painter?.scene.setYear(null);
        }, 650);
        break;
      }
      case 'fold-started':
        playSound('bend');
        break;
      case 'crease-pressed':
        feel(Light);
        playSound(CREASES[Math.min(creases, 2)]);
        setCreases((count) => count + 1);
        break;
      case 'folded':
        setTimeout(() => playSound('unfold'), 140);
        go('lid');
        break;
      case 'lid-moved':
        playSound('lidOff');
        break;
      case 'lid-off':
        feel(Soft);
        go('drop');
        break;
      case 'landed':
        noteLanded(db, notes.listByJar(jar.id).length);
        setTimeout(() => go('keep'), 750);
        break;
      case 'closed':
        feel(Medium);
        playSound('lidOn');
        setTimeout(() => go('seal'), 1300);
        break;
    }
  };

  // The scene is alive for as long as the introduction runs.
  useEffect(() => {
    if (!painter) return;
    painter.scene.setYear(jar.year);
    painter.scene.setNotes([]);
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      show.advance(Math.min(1 / 20, Math.max(0, now - last) / 1000));
      last = now;
      painter.scene.setRitualMoment(show.moment());
      painter.paint(show.view());
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [painter, show, jar.year]);

  const darkness = useSharedValue(0.93);
  const dark = useAnimatedStyle(() => ({ opacity: darkness.value }));
  const lightUp = useCallback(() => {
    feel(ExpoHaptics.ImpactFeedbackStyle.Light);
    playSound('cord');
    // An old bulb: it catches, fails, and then comes on.
    darkness.value = reducedMotion
      ? withTiming(0, { duration: 500 })
      : withDelay(
          120,
          withSequence(
            withTiming(0.4, { duration: 60 }),
            withTiming(0.85, { duration: 110 }),
            withTiming(0.25, { duration: 70 }),
            withTiming(0.55, { duration: 90 }),
            withTiming(0, { duration: 900 }),
          ),
        );
    setTimeout(() => go(unavailable ? 'name' : 'turn'), 900);
    if (unavailable) setTagPlace({ x: stage.width / 2, y: stage.height / 2, unit: 120 });
  }, [darkness, feel, go, reducedMotion, stage, unavailable]);

  const tieTag = () => {
    const words = name.trim();
    settings.update({ owner_name: words || null });
    Keyboard.dismiss();
    setTiedName(words || null);
    setReturning(true);
    playSound('slide');
  };
  const tagTied = useCallback(() => {
    painter?.scene.setYear(jar.year);
    feel(ExpoHaptics.ImpactFeedbackStyle.Medium);
    playSound('tap');
    setTagPlace(null);
    go('write');
  }, [feel, go, jar.year, painter]);

  const startFolding = handleSubmit(async (values) => {
    if (saving.current) return;
    saving.current = true;
    const result = saveNote(values);
    if (result.status !== 'saved') {
      saving.current = false;
      showSlip('Your note was not saved', 'Your words are still here. Please try again.');
      return;
    }
    // The note is safe from here on. If the app closes now, it opens on Home with the note in the jar.
    new JarRepository(db).syncNoteCount(jar.id);
    settings.update({ onboarding_completed: 1 });
    notifyDataChanged();
    if (!painter) {
      Keyboard.dismiss();
      go('seal');
      return;
    }
    Keyboard.dismiss();
    const [from, picture] = await Promise.all([
      new Promise<{ x: number; y: number; width: number; height: number }>((resolve) => {
        page.current!.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
      }),
      photographPage(page),
    ]);
    pictureFile.current = picture?.file ?? null;
    if (picture) {
      try {
        painter.scene.setWriting(picture.source);
      } catch {
        // The paper is drawn with plain ruled lines instead.
      }
    }
    const saved = notes.listByJar(jar.id);
    const index = saved.findIndex((note) => note.id === result.noteId);
    const looks = noteLooks(saved);
    painter.scene.setNotes(looks, [index]);
    painter.scene.startRitual({ index, look: looks[index], from, inPlace: true });
    go('fold');
    // The drawn page is now exactly under the real one.
    requestAnimationFrame(() => requestAnimationFrame(() => setFolding(true)));
  });

  const leave = useCallback(() => {
    playSound('home');
    go('home');
  }, [go]);
  useEffect(() => {
    if (!circled || step !== 'seal') return;
    const timer = setTimeout(leave, PROMISE_MS);
    return () => clearTimeout(timer);
  }, [leave, circled, step]);
  useEffect(() => {
    if (step !== 'home') return;
    const timer = setTimeout(() => {
      deleteTemporary(pictureFile.current);
      onArrive();
    }, 1450);
    return () => clearTimeout(timer);
    // Arriving happens once.
  }, [step]);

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

  const line =
    step === 'fold'
      ? FOLD_LINES[Math.min(creases, 2)]
      : circled
        ? 'Nothing you write\nleaves this circle.'
        : sealed
          ? 'Now draw a circle\naround it.'
          : LINES[step];
  useEffect(() => {
    if (line) AccessibilityInfo.announceForAccessibility(line.replace('\n', ' '));
  }, [line]);

  const action = ACTIONS[step];
  const seal = stage.width / 2 - SEAL / 2;
  const sealing = sealingLayout(stage);
  const showLine = step !== 'home' && !(step === 'write' && folding);

  return (
    <View style={styles.root}>
      {step !== 'home' && <StatusBar style="light" />}
      <NamePicture name={tiedName} onReady={(picture) => painter?.scene.setName(picture)} />
      <GestureDetector gesture={hand}>
        <View
          style={StyleSheet.absoluteFill}
          collapsable={false}
          testID="introduction"
          accessible={Boolean(action)}
          accessibilityRole="button"
          accessibilityLabel={action}
          onAccessibilityTap={() => show.tap()}
        >
          {unavailable ? (
            <View style={styles.still}>
              <JarStill count={step === 'seal' ? 1 : 0} height={stage.height * 0.5} />
            </View>
          ) : (
            <JarCanvas onReady={setPainter} onUnavailable={() => setUnavailable(true)} />
          )}
        </View>
      </GestureDetector>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dark, dark]} pointerEvents="none" />

      {step === 'light' && <LampCord length={stage.height * 0.36} onPull={lightUp} />}

      {showLine && line && step !== 'write' && (
        <Animated.View
          key={line}
          exiting={FadeOut.duration(220)}
          style={[styles.line, { top: insets.top + (step === 'light' ? stage.height * 0.56 : 64) }]}
          pointerEvents="none"
        >
          <Written color={CHALK} delay={step === 'light' ? 700 : 260}>
            {line}
          </Written>
          {step === 'light' && (
            <Written variant="handwritten" color={QUIET_CHALK} delay={2300}>
              Pull the cord.
            </Written>
          )}
          {circled && (
            <Animated.View entering={FadeIn.delay(900).duration(500)}>
              <Text variant="body" color={QUIET_CHALK} style={styles.promise}>
                No account and no cloud. It all stays on this phone, unless you share something yourself.
              </Text>
            </Animated.View>
          )}
        </Animated.View>
      )}

      {tagPlace && (
        <>
          <PaperTag
            year={jar.year}
            name={name}
            onChange={setName}
            onSubmit={tieTag}
            top={insets.top + 128}
            screenWidth={stage.width}
            jarTag={tagPlace}
            returning={returning}
            onReturned={tagTied}
          />
          {!returning && (
            <Animated.View
              entering={FadeIn.delay(600)}
              exiting={FadeOut.duration(150)}
              style={[styles.underTag, { top: insets.top + 128 + 258 + 14 }]}
            >
              <Button variant="secondary" label={name.trim() ? 'Tie it on' : 'Leave it blank'} onPress={tieTag} />
            </Animated.View>
          )}
        </>
      )}

      {(step === 'write' || (step === 'fold' && !folding)) && (
        <KeyboardAvoidingView behavior="padding" style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Animated.View
            entering={reducedMotion ? FadeIn : SlideInDown.duration(620)}
            style={[styles.writing, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 14 }]}
          >
            <Written color={CHALK} delay={500}>
              {LINES.write!}
            </Written>
            <NoteComposer
              ref={page}
              control={control}
              charCount={charCount}
              counterColor={charCount >= 130 ? '#F0B48A' : QUIET_CHALK}
              color={color}
            />
            <MoodPicker value={color} onChange={(mood) => setValue('color', mood)} onDark />
            {hasWords && (
              <Animated.View entering={FadeIn.duration(250)} style={styles.done}>
                <Button variant="secondary" label="Fold it up" onPress={() => void startFolding()} />
              </Animated.View>
            )}
          </Animated.View>
        </KeyboardAvoidingView>
      )}

      {step === 'seal' && (
        <Animated.View
          entering={FadeIn.duration(350)}
          exiting={FadeOut.duration(400)}
          style={{
            position: 'absolute',
            left: seal,
            top: sealing.bottom - (sealing.height * 1.35) / JAR_HEIGHT - SEAL / 2,
          }}
        >
          <WaxSeal
            size={SEAL}
            onPress={() => playSound('seal')}
            onPressed={() => {
              feel(ExpoHaptics.ImpactFeedbackStyle.Heavy);
              setSealed(true);
            }}
          />
        </Animated.View>
      )}
      {sealed && step === 'seal' && (
        <Animated.View entering={FadeIn.delay(500)} exiting={FadeOut.duration(400)} style={StyleSheet.absoluteFill}>
          <JarCircle
            middle={{ x: sealing.centerX, y: sealing.bottom - sealing.height * 0.5 }}
            across={Math.min(stage.width * 0.44, sealing.height * 0.56)}
            down={sealing.height * 0.69}
            onDrawn={() => {
              feel(ExpoHaptics.ImpactFeedbackStyle.Medium);
              setCircled(true);
            }}
          />
        </Animated.View>
      )}
      {circled && step === 'seal' && (
        <View
          style={StyleSheet.absoluteFill}
          onTouchEnd={leave}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Go to my jar"
          onAccessibilityTap={leave}
        />
      )}

      {(step === 'light' || step === 'turn' || step === 'name' || (step === 'write' && !folding)) && (
        <Animated.View exiting={FadeOut} style={[styles.skip, { top: insets.top + 6 }]}>
          <Button variant="ghost" label="Skip" onPress={onSkip} textStyle={styles.quiet} />
        </Animated.View>
      )}
      {step === 'light' && (
        <View style={[styles.restore, { bottom: insets.bottom + 12 }]}>
          <Button variant="ghost" label="I have a backup" onPress={onRestore} textStyle={styles.quiet} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  dark: { backgroundColor: '#17110D' },
  still: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2C231A' },
  line: { position: 'absolute', left: 24, right: 24, gap: 10 },
  promise: { textAlign: 'center', paddingHorizontal: 20 },
  underTag: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  writing: { flex: 1, paddingHorizontal: 22, gap: 12 },
  done: { alignItems: 'center' },
  skip: { position: 'absolute', right: 8 },
  restore: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  quiet: { color: QUIET_CHALK, fontSize: 15 },
});
