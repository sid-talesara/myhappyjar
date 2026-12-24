import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import type { Note } from '@myhappyjar/core';
import { playSound } from '../../../services/sound';
import { FoldedNote } from './FoldedNote';

const SIZE = 66;

/** An old note that has slipped out and lies beside the jar. */
export function SlippedNote({ note, onPress }: { note: Note; onPress: () => void }) {
  const reducedMotion = useReducedMotion();
  const out = useSharedValue(reducedMotion ? 1 : 0);
  const nudge = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    out.value = withDelay(900, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
    // It stirs now and then.
    nudge.value = withDelay(
      4200,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 130 }),
          withTiming(-0.7, { duration: 170 }),
          withTiming(0, { duration: 200 }),
          withDelay(5200, withTiming(0, { duration: 0 })),
        ),
        3,
      ),
    );
  }, [nudge, out, reducedMotion]);

  const rolling = useAnimatedStyle(() => ({
    opacity: Math.min(1, out.value * 4),
    transform: [{ translateX: (1 - out.value) * 74 }, { rotate: `${(1 - out.value) * 300 - 10 + nudge.value * 9}deg` }],
  }));

  return (
    <Animated.View style={[styles.root, rolling]}>
      <Pressable
        onPress={() => {
          playSound('slide');
          onPress();
        }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="An old note slipped out"
        accessibilityHint="Opens it"
        testID="slipped-note"
      >
        <FoldedNote mood={note.color} size={SIZE} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ root: { position: 'absolute', left: 14, bottom: 18 } });
