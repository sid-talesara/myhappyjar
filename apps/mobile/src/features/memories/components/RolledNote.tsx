import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import type { NoteColorEnum } from '@myhappyjar/core';
import { FoldedNote } from '../../jar';
import { MOODS } from '../../add-note/moods';

export const ROLLED = 96;

interface Place {
  x: number;
  y: number;
}

interface RolledNoteProps {
  mood: NoteColorEnum;
  /** Which one out of the jar this is, from 0. */
  order: number;
  mouth: Place;
  /** Where it comes to rest on the table. */
  rest: Place;
  /** Where it is held once it is picked. */
  hold: Place;
  /** It can only be picked once it is `waiting`. */
  state: 'rolling' | 'waiting' | 'picked' | 'left';
  onPick: () => void;
}

/** A folded note that drops out of the jar, bounces, and rolls to its place. */
export function RolledNote({ mood, order, mouth, rest, hold, state, onPick }: RolledNoteProps) {
  const reducedMotion = useReducedMotion();
  const out = useSharedValue(reducedMotion ? 1 : 0);
  const picked = useSharedValue(0);
  const gone = useSharedValue(0);

  useEffect(() => {
    out.value = withDelay(order * 190, withTiming(1, { duration: reducedMotion ? 0 : 1050, easing: Easing.linear }));
  }, [order, out, reducedMotion]);

  useEffect(() => {
    picked.value = withTiming(state === 'picked' ? 1 : 0, { duration: 330, easing: Easing.inOut(Easing.cubic) });
    // The scene takes over the picked one, and the others step back.
    gone.value =
      state === 'waiting' || state === 'rolling'
        ? withTiming(0, { duration: 250 })
        : withDelay(state === 'picked' ? 260 : 0, withTiming(1, { duration: state === 'picked' ? 130 : 220 }));
  }, [gone, picked, state]);

  const tilt = [-9, 6, -4][order % 3];
  const place = useAnimatedStyle(() => {
    const t = out.value;
    const x = interpolate(
      t,
      [0, 0.3, 0.55, 0.8, 1],
      [mouth.x, mouth.x + 14, mouth.x + (rest.x - mouth.x) * 0.55, mouth.x + (rest.x - mouth.x) * 0.92, rest.x],
    );
    const drop = rest.y - mouth.y;
    const fall = Math.min(1, t / 0.32);
    const hop = t > 0.32 && t < 0.56 ? Math.sin(((t - 0.32) / 0.24) * Math.PI) * 26 : 0;
    const hop2 = t > 0.56 && t < 0.72 ? Math.sin(((t - 0.56) / 0.16) * Math.PI) * 8 : 0;
    const y = mouth.y + drop * fall * fall - hop - hop2;
    const spin = interpolate(t, [0, 1], [90, 0]) + interpolate(t, [0.3, 1], [0, -360], 'clamp') + tilt;
    return {
      opacity: Math.min(1, t * 9) * (1 - gone.value),
      transform: [
        { translateX: x + (hold.x - x) * picked.value - ROLLED / 2 },
        { translateY: y + (hold.y - y) * picked.value - ROLLED / 2 },
        { rotate: `${spin * (1 - picked.value)}deg` },
        { scale: interpolate(t, [0, 0.3], [0.45, 1], 'clamp') * (1 + 0.25 * picked.value) },
      ],
    };
  });

  return (
    <Animated.View style={[styles.root, place]} pointerEvents={state === 'waiting' ? 'auto' : 'none'}>
      <Pressable
        onPress={onPick}
        accessibilityRole="button"
        accessibilityLabel={`A ${MOODS[mood].name.toLowerCase()} note`}
        accessibilityHint="Unfolds it"
        testID="rolled-note"
      >
        <FoldedNote mood={mood} size={ROLLED} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, top: 0, width: ROLLED, height: ROLLED },
});
