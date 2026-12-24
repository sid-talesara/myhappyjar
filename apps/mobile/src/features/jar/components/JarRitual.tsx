import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { KeepsakeKind } from '@myhappyjar/core';
import { Text } from '@myhappyjar/ui';
import { playSound } from '../../../services/sound';
import { homeJarLayout } from '../layout';
import { BEATS } from '../scene/ritual';
import { NamePicture } from './NamePicture';
import { JarCanvas, noteLooks, type JarNote, type JarPainter } from './JarCanvas';

const FADE_MS = 240;
/** Once the user has seen it this many times, it gets out of their way sooner. */
const KNOWS_IT = 7;
const BRISK = 1.5;
const CREASES = ['crease1', 'crease2', 'crease3'] as const;

export interface RitualNote {
  /** Position of the note in `notes`. */
  index: number;
  /** The composer's paper, in window coordinates. */
  from: { x: number; y: number; width: number; height: number };
  /** Loads a picture of the written page for the paper to carry, when one could be taken. */
  writing: TexImageSource | null;
}

interface JarRitualProps {
  /** Null while the user is still writing. The scene is prepared in the meantime. */
  note: RitualNote | null;
  /** Every note in the jar, including the one going in. */
  notes: JarNote[];
  year: number;
  /** The name on the tag. */
  owner: string | null;
  /** What hangs on the string, as Home shows it. */
  keepsakes?: KeepsakeKind[];
  caption: string;
  onCrease: () => void;
  onLand: () => void;
  /** The screen underneath is now hidden and can be cleared away. */
  onCovered: () => void;
  /** The jar has closed. Update Home, which is revealed next. */
  onSettled: () => void;
  onDone: () => void;
}

/**
 * The page folds itself up and drops into the jar. Drawn over everything, it begins with
 * the paper exactly where the user was writing, and ends with the jar exactly where Home
 * shows it. Tap to skip.
 */
export function JarRitual(props: JarRitualProps) {
  const { note, notes, year, owner, caption } = props;
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const callbacks = useRef(props);
  callbacks.current = props;

  const [painter, setPainter] = useState<JarPainter | null>(null);
  const [name, setName] = useState<TexImageSource | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [dimmed, setDimmed] = useState(false);
  const root = useRef<View>(null);
  const place = useRef({ x: 0, y: 0, width: window.width, height: window.height });
  const finish = useRef<() => void>(() => {});
  const opacity = useSharedValue(0);
  const captionOpacity = useSharedValue(0);

  const measure = useCallback(() => {
    root.current?.measureInWindow((x, y, width, height) => {
      if (width > 0) place.current = { x: x || 0, y: y || 0, width, height };
    });
  }, []);

  useEffect(() => painter?.scene.setName(name), [painter, name]);

  useEffect(() => {
    if (!note) return;
    const leave = () => {
      callbacks.current.onSettled();
      setDimmed(false);
      // Give Home a moment to draw the new note before showing it.
      opacity.value = withDelay(
        80,
        withTiming(0, { duration: FADE_MS }, (finished) => {
          if (finished) runOnJS(callbacks.current.onDone)();
        }),
      );
    };
    if (unavailable) {
      callbacks.current.onLand();
      leave();
      return;
    }
    if (!painter) return; // Runs again as soon as the scene is ready.

    const { scene } = painter;
    const looks = noteLooks(notes);
    const { x, y } = place.current;
    scene.setYear(year);
    scene.setKeepsakes(callbacks.current.keepsakes ?? []);
    scene.setNotes(looks, [note.index]);
    if (note.writing) {
      try {
        scene.setWriting(note.writing);
      } catch {
        // The paper is drawn with plain ruled lines instead.
      }
    }
    scene.startRitual({
      index: note.index,
      look: looks[note.index],
      from: { ...note.from, x: note.from.x - x, y: note.from.y - y },
    });

    const cues: { at: number; run: () => void }[] = [
      { at: FADE_MS / 1000, run: () => callbacks.current.onCovered() },
      { at: 0.4, run: () => setDimmed(true) },
      { at: BEATS.creases[0] - 0.36, run: () => playSound('bend') },
      ...BEATS.creases.map((at, i) => ({
        at: at - 0.03,
        run: () => {
          playSound(CREASES[i]);
          callbacks.current.onCrease();
        },
      })),
      { at: BEATS.lidOff, run: () => playSound('lidOff') },
      { at: BEATS.creases[2] + 0.1, run: () => playSound('unfold') },
      { at: BEATS.lidClosed - 0.04, run: () => playSound('lidOn') },
      {
        at: BEATS.land,
        run: () => {
          callbacks.current.onLand();
          captionOpacity.value = withTiming(1, { duration: 350 });
        },
      },
      { at: BEATS.lidClosed - 0.45, run: () => (captionOpacity.value = withTiming(0, { duration: 300 })) },
    ].sort((a, b) => a.at - b.at);

    const pace = notes.length > KNOWS_IT ? BRISK : 1;
    let time = 0;
    let last = performance.now();
    let frame = 0;
    const paint = () => {
      scene.setRitualTime(time);
      const { x: left, y: top, width, height } = place.current;
      const home = homeJarLayout(window.width, window.height, insets);
      painter.paint({
        width,
        height,
        layout: { ...home, centerX: home.centerX - left, bottom: home.bottom - top },
        spin: 0,
        tilt: 0,
      });
    };
    const tick = (now: number) => {
      // A slow frame stretches the moment a little rather than skipping part of it.
      time += Math.min(1 / 20, Math.max(0, now - last) / 1000) * pace;
      last = now;
      while (cues.length > 0 && cues[0].at <= time) cues.shift()!.run();
      paint();
      if (time < BEATS.end) frame = requestAnimationFrame(tick);
      else finish.current();
    };

    finish.current = () => {
      cancelAnimationFrame(frame);
      finish.current = () => {};
      captionOpacity.value = withTiming(0, { duration: 120 });
      time = BEATS.end;
      paint();
      callbacks.current.onCovered();
      leave();
    };
    AccessibilityInfo.announceForAccessibility('Folding your note into the jar');
    opacity.value = withTiming(1, { duration: FADE_MS });
    paint();
    frame = requestAnimationFrame((now) => {
      last = now;
      tick(now);
    });
    return () => cancelAnimationFrame(frame);
    // One ritual per note. Everything else is fixed by the time it starts.
  }, [note, painter, unavailable]);

  const rootStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const captionStyle = useAnimatedStyle(() => ({ opacity: captionOpacity.value }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, rootStyle]} pointerEvents={note ? 'auto' : 'none'}>
      <NamePicture name={owner} onReady={setName} />
      <View ref={root} style={StyleSheet.absoluteFill} collapsable={false} onLayout={measure}>
        <JarCanvas onReady={setPainter} onUnavailable={() => setUnavailable(true)} />
        <Animated.View style={[styles.caption, { top: insets.top + window.height * 0.09 }, captionStyle]}>
          <Text variant="voice" color="#F5F0E8" style={styles.center}>
            {caption}
          </Text>
        </Animated.View>
        {note && (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => finish.current()}
            accessibilityRole="button"
            accessibilityLabel="Skip the animation"
          />
        )}
      </View>
      {dimmed && <StatusBar style="light" />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  caption: { position: 'absolute', left: 24, right: 24 },
  center: { textAlign: 'center' },
});
