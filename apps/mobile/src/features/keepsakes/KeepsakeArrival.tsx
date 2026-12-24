import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { JarRepository, KeepsakeRepository, PreferencesRepository, type KeepsakeKind } from '@myhappyjar/core';
import { Button, Sketch, Text, colors, penStroke } from '@myhappyjar/ui';
import { Written } from '../../components/Written';
import { notifyDataChanged } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { playSound } from '../../services/sound';
import { Twine } from './KeepsakeString';
import { KEEPSAKES } from './keepsakes';

const SIZE = 190;
const THREAD = 128;
const LANDS_AFTER = 520;
const sag = (t: number) => 12 + 22 * 4 * t * (1 - t);

/** Short pen strokes all around, for the moment it arrives. */
function rays(size: number): string {
  const strokes: string[] = [];
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2 + 0.2;
    // Leaves room for the string.
    if (Math.sin(angle) < -0.85) continue;
    const from = size * (0.37 + 0.02 * (i % 3));
    const to = from + size * (i % 2 ? 0.07 : 0.11);
    const at = (reach: number) => [size / 2 + Math.cos(angle) * reach, size / 2 + Math.sin(angle) * reach];
    strokes.push(penStroke([...at(from), ...at(to)], { width: 3.4, seed: i + 2 }));
  }
  return strokes.join('');
}

/** A new keepsake comes down on a string. The user hangs it on the jar. */
export function KeepsakeArrival({ year, kind }: { year: number; kind: KeepsakeKind }) {
  const db = useDb();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const { drawing, tint, greeting, meaning, name } = KEEPSAKES[kind];
  const burst = useMemo(() => rays(SIZE * 1.9), []);
  const [haptics] = useState(() => Boolean(new PreferencesRepository(db).get()?.haptics_enabled));

  const fall = useSharedValue(reducedMotion ? 0 : -(SIZE + THREAD + 160));
  const swing = useSharedValue(0);
  const glow = useSharedValue(reducedMotion ? 1 : 0);

  const push = useCallback(
    (degrees: number) => {
      playSound('glass');
      if (reducedMotion) return;
      swing.value = withSequence(
        withTiming(degrees, { duration: 160 }),
        withSpring(0, { damping: 2.4, stiffness: 46, mass: 0.8 }),
      );
    },
    [reducedMotion, swing],
  );

  useEffect(() => {
    if (!reducedMotion) {
      playSound('slide');
      fall.value = withSpring(0, { damping: 13, stiffness: 95, overshootClamping: true });
      glow.value = withDelay(LANDS_AFTER, withSpring(1, { damping: 9, stiffness: 120 }));
    }
    const landing = setTimeout(
      () => {
        push(11);
        if (haptics) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      },
      reducedMotion ? 0 : LANDS_AFTER,
    );
    return () => clearTimeout(landing);
  }, [fall, glow, haptics, push, reducedMotion]);

  // However the user leaves, it is on the jar and is not presented again.
  useEffect(
    () => () => {
      new KeepsakeRepository(db).hang(year);
      notifyDataChanged();
    },
    [db, year],
  );

  const share = () => {
    const jar = new JarRepository(db).getCurrentYear(year);
    if (jar) router.replace({ pathname: '/share/jar/[id]', params: { id: String(jar.id) } });
  };

  const hanging = useAnimatedStyle(() => ({
    transform: [{ translateY: fall.value }, { rotate: `${swing.value}deg` }],
  }));
  const shining = useAnimatedStyle(() => ({
    opacity: Math.min(1, glow.value),
    transform: [{ scale: 0.7 + 0.3 * glow.value }],
  }));

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.stage}>
        <Animated.View style={[styles.burst, shining]} pointerEvents="none">
          <Svg width={SIZE * 1.9} height={SIZE * 1.9}>
            <Path d={burst} fill={colors.accentSoft} />
          </Svg>
        </Animated.View>
        <Animated.View style={[styles.hanging, hanging]}>
          <View style={styles.thread} />
          <Pressable onPress={() => push(14)} accessibilityLabel={name} accessibilityRole="image" testID="keepsake">
            <Sketch name={drawing} size={SIZE} wash={tint} weight={0.72} />
          </Pressable>
        </Animated.View>
        <Twine width={width} sag={sag} height={50} />
      </View>
      <View style={styles.words}>
        <Written delay={reducedMotion ? 0 : 900}>{greeting}</Written>
        <Animated.View entering={reducedMotion ? undefined : FadeIn.delay(1900).duration(400)}>
          <Text variant="body" color={colors.inkMuted} style={styles.center}>
            {meaning}
          </Text>
        </Animated.View>
      </View>
      <Animated.View entering={reducedMotion ? undefined : FadeIn.delay(2200).duration(400)} style={styles.actions}>
        <Button size="lg" label={kind === 'year' ? 'Seal my jar' : 'Hang it on my jar'} onPress={() => router.back()} />
        <Button variant="ghost" label="Share my jar" onPress={share} />
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  stage: { flex: 1, minHeight: 320, overflow: 'hidden' },
  hanging: { position: 'absolute', top: 30, alignSelf: 'center', alignItems: 'center', transformOrigin: 'top' },
  thread: { width: 3, height: THREAD, marginBottom: -12, backgroundColor: '#A87850' },
  burst: { position: 'absolute', top: 30 + THREAD - 12 + SIZE / 2 - SIZE * 0.95, alignSelf: 'center' },
  words: { paddingHorizontal: 32, gap: 12, minHeight: 170 },
  center: { textAlign: 'center' },
  actions: { paddingHorizontal: 24, paddingBottom: 12, gap: 4 },
});
