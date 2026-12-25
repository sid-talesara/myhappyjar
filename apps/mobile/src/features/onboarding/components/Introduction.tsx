/**
 * The introduction. There is nothing to read through: the user lights a lamp, turns the jar,
 * writes on its tag, writes a first real note, adds a photo or their voice if they like, folds it,
 * drops it in and seals the jar. It ends on Home with that note inside. It can't be skipped, and
 * opened again halfway, it goes on from the last thing that was kept.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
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
import {
  JarRepository,
  NoteRepository,
  PreferencesRepository,
  promptForDay,
  toDateKey,
  type NoteColorEnum,
} from '@myhappyjar/core';
import { Button, Press, Text, colors } from '@myhappyjar/ui';
import { useKeyboardHeight } from '../../../hooks/useKeyboardHeight';
import { useScreenSize } from '../../../hooks/useScreenSize';
import { showSlip } from '../../../components/Slip';
import { Written } from '../../../components/Written';
import { notifyDataChanged } from '../../../db/changes';
import { useDb } from '../../../providers/DbProvider';
import { arrived } from '../../../services/arrival';
import { noteLanded } from '../../../services/feedback';
import { deleteMedia, deleteTemporary, persistAttachments } from '../../../services/media';
import { photographPage } from '../../../services/photograph';
import { measureOnScreen, type ScreenRect } from '../../../services/screen';
import { CHALK, QUIET_CHALK } from '../../../theme/lamp';
import { MoodPicker } from '../../add-note/components/MoodPicker';
import { NoteComposer } from '../../add-note/components/NoteComposer';
import { useAddNoteForm } from '../../add-note/hooks/useAddNoteForm';
import { useAttaching } from '../../add-note/hooks/useAttaching';
import { useSaveNote } from '../../add-note/hooks/useSaveNote';
import { InstantCamera } from '../../camera';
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
import { MoreThanWords } from './MoreThanWords';
import { PaperTag, type TagPlace } from './PaperTag';
import { SEAL_ROOM, WaxSeal } from './WaxSeal';

/** How long the promise stays up after the seal is pressed. A tap moves on sooner. */
const PROMISE_MS = 6400;
/** The height the first note needs above the keyboard with its question and the moods, and with only the moods. */
const ROOM_FOR_ALL = 486;
const ROOM_FOR_MOODS = 390;

/** What the jar says at each step. */
const LINES: Partial<Record<Step, string>> = {
  light: 'It’s dark in here.',
  turn: 'This is your jar.\nCan you find its tag?',
  name: 'Whose jar is it?',
  write: 'What made you\nsmile today?',
  gather: 'Keep more than\nthe words?',
  lid: 'Now lift the lid.',
  drop: 'And let it fall in.',
  keep: 'I’ll keep it safe\nuntil the year ends.',
  seal: 'Now seal it.',
};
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
  onRestore: () => void;
}

export function Introduction({ onArrive, onRestore }: IntroductionProps) {
  const db = useDb();
  const window = useScreenSize();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [{ jar, notes, settings, owner, first }] = useState(() => {
    const jar = new JarRepository(db).openYear(new Date().getFullYear());
    const notes = new NoteRepository(db);
    const settings = new PreferencesRepository(db);
    const owner = settings.get()?.owner_name ?? null;
    const first: Step = notes.listByJar(jar.id).length > 0 ? 'seal' : owner ? 'write' : 'light';
    return { jar, notes, settings, owner, first };
  });

  const [step, setStep] = useState<Step>(first);
  const [painter, setPainter] = useState<JarPainter | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [name, setName] = useState('');
  const [tiedName, setTiedName] = useState<string | null>(owner);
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
  const photo = watch('image_uri') ?? null;
  const voice = watch('audio_uri') ?? null;
  const hasWords = (watch('text') ?? '').trim().length > 0;
  const attaching = useAttaching({ onAudio: (uri) => setValue('audio_uri', uri) });
  const [cameraOpen, setCameraOpen] = useState(false);
  // The jar's own question comes first. After it come the questions of the day.
  const [swaps, setSwaps] = useState(0);
  const prompt = useMemo(() => (swaps > 0 ? promptForDay(toDateKey(new Date()), { swaps: swaps - 1 }) : null), [swaps]);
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
  const [show] = useState(() => {
    const jarShow = new JarPerformance(stage, reducedMotion, (event) => respond.current(event));
    if (first !== 'light') jarShow.go(first);
    return jarShow;
  });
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
          setTagPlace(place ?? { x: stage.width / 2, y: stage.height / 2, unit: 120 });
          painter?.scene.setYear(null);
        }, 650);
        break;
      }
      case 'fold-started':
        feel(Soft);
        break;
      case 'crease-pressed':
        feel(Light);
        if (creases === 2) playSound('fold');
        setCreases((count) => count + 1);
        break;
      case 'folded':
        go('lid');
        break;
      case 'lid-moved':
        feel(Soft);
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
        setTimeout(() => go('seal'), 1300);
        break;
    }
  };

  useEffect(() => {
    if (painter) arrived();
  }, [painter]);

  // The scene is alive for as long as the introduction runs.
  useEffect(() => {
    if (!painter) return;
    painter.scene.setYear(jar.year);
    painter.scene.setNotes(noteLooks(notes.listByJar(jar.id)));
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
  }, [painter, show, notes, jar.id, jar.year]);

  const darkness = useSharedValue(0.93);
  const dark = useAnimatedStyle(() => ({ opacity: darkness.value }));
  const drawn = Boolean(painter) || unavailable;
  useEffect(() => {
    // The lamp was already lit the last time. The dark lifts once there is a jar to see.
    if (first !== 'light' && drawn) darkness.value = withDelay(200, withTiming(0, { duration: 900 }));
  }, [darkness, drawn, first]);
  const lightUp = useCallback(() => {
    feel(ExpoHaptics.ImpactFeedbackStyle.Light);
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
  };
  const tagTied = useCallback(() => {
    painter?.scene.setYear(jar.year);
    feel(ExpoHaptics.ImpactFeedbackStyle.Medium);
    setTagPlace(null);
    go('write');
  }, [feel, go, jar.year, painter]);

  const keyboard = useKeyboardHeight();
  const room = keyboard > 0 ? stage.height - insets.top - keyboard : Infinity;
  const showMoods = room >= ROOM_FOR_MOODS;
  const gather = () => {
    Keyboard.dismiss();
    // With the keyboard gone the moods are back in view, and can still be chosen.
    if (showMoods) go('gather');
  };
  const backToWriting = useCallback(() => {
    if (!saving.current && !attaching.recording) go('write');
  }, [attaching.recording, go]);
  useEffect(() => {
    if (step !== 'gather') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      backToWriting();
      return true;
    });
    return () => subscription.remove();
  }, [backToWriting, step]);

  const startFolding = handleSubmit(async (values) => {
    if (saving.current || attaching.recording) return;
    saving.current = true;
    let kept: ReturnType<typeof persistAttachments>;
    try {
      kept = persistAttachments(values.image_uri, values.audio_uri);
    } catch {
      saving.current = false;
      showSlip('Your photo or recording could not be saved', 'Your phone may be low on space.');
      return;
    }
    const result = saveNote({
      ...values,
      prompt_id: prompt?.id ?? null,
      image_uri: kept.photo,
      audio_uri: kept.voice,
    });
    if (result.status !== 'saved') {
      deleteMedia(kept.photo);
      deleteMedia(kept.voice);
      saving.current = false;
      showSlip('Your note was not saved', 'Your words are still here. Please try again.');
      return;
    }
    // The note is safe from here on. If the app closes now, it opens again with the note in the jar, ready to seal.
    deleteTemporary(values.image_uri);
    deleteTemporary(values.audio_uri);
    new JarRepository(db).syncNoteCount(jar.id);
    notifyDataChanged();
    if (!painter) {
      Keyboard.dismiss();
      go('seal');
      return;
    }
    Keyboard.dismiss();
    const [from, picture] = await Promise.all([
      new Promise<ScreenRect>((resolve) => measureOnScreen(page, resolve)),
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
  const sealing = sealingLayout(stage);
  const onPaper = step === 'write' || step === 'gather' || (step === 'fold' && !folding);
  const showLine = step !== 'home';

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

      {showLine && line && !onPaper && (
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
          {step === 'seal' && !sealed && (
            <Written variant="handwritten" color={QUIET_CHALK} delay={1100}>
              Press and hold the stamp.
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

      {onPaper && (
        <KeyboardAvoidingView behavior="padding" style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Animated.View
            entering={reducedMotion ? FadeIn : SlideInDown.duration(620)}
            style={[
              styles.writing,
              { paddingTop: insets.top + (keyboard > 0 ? 20 : 60), paddingBottom: insets.bottom + 14 },
            ]}
          >
            {room >= ROOM_FOR_ALL && (
              <Written color={CHALK} delay={step === 'write' && swaps === 0 ? 500 : 150}>
                {step === 'write' ? (prompt?.text ?? LINES.write!) : LINES.gather!}
              </Written>
            )}
            <View>
              <NoteComposer
                ref={page}
                control={control}
                charCount={charCount}
                counterColor={charCount >= 130 ? '#F0B48A' : QUIET_CHALK}
                color={color}
              />
              {step !== 'write' && (
                <Pressable
                  onPress={backToWriting}
                  style={StyleSheet.absoluteFill}
                  accessibilityRole="button"
                  accessibilityLabel="Change what you wrote"
                />
              )}
            </View>
            {step === 'write' ? (
              <>
                {showMoods && <MoodPicker value={color} onChange={(mood) => setValue('color', mood)} onDark />}
                {hasWords ? (
                  <Animated.View key="done" entering={FadeIn.duration(250)} style={styles.done}>
                    <Button variant="secondary" label="That’s it" onPress={gather} />
                  </Animated.View>
                ) : (
                  <Press onPress={() => setSwaps(swaps + 1)} style={styles.another} accessibilityRole="button">
                    <Text variant="body" color={QUIET_CHALK} style={styles.underlined}>
                      Ask me something else
                    </Text>
                  </Press>
                )}
              </>
            ) : (
              <>
                <MoreThanWords
                  tall={Math.min(205, Math.max(132, (stage.height - insets.top - insets.bottom - 376) / 2))}
                  photo={photo}
                  voice={voice}
                  attaching={attaching}
                  onCamera={() => setCameraOpen(true)}
                  onRemovePhoto={() => setValue('image_uri', null)}
                  onRemoveVoice={() => setValue('audio_uri', null)}
                />
                <View style={styles.done}>
                  <Button
                    variant="secondary"
                    label={photo || voice ? 'Fold it up' : 'Just the words'}
                    onPress={() => void startFolding()}
                    disabled={attaching.recording}
                  />
                </View>
              </>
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
            left: stage.width / 2 - SEAL_ROOM.width / 2,
            top: sealing.bottom - (sealing.height * 1.35) / JAR_HEIGHT - SEAL_ROOM.middle,
          }}
        >
          <WaxSeal
            onPress={() => feel(ExpoHaptics.ImpactFeedbackStyle.Soft)}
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

      {step === 'light' && (
        <View style={[styles.restore, { bottom: insets.bottom + 12 }]}>
          <Button variant="ghost" label="I have a backup" onPress={onRestore} textStyle={styles.quiet} />
        </View>
      )}
      {cameraOpen && (
        <InstantCamera
          onKeep={(uri) => {
            setValue('image_uri', uri);
            setCameraOpen(false);
          }}
          onClose={() => setCameraOpen(false)}
        />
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
  another: { minHeight: 48, alignSelf: 'center', justifyContent: 'center' },
  underlined: { textDecorationLine: 'underline' },
  restore: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  quiet: { color: QUIET_CHALK, fontSize: 15 },
});
