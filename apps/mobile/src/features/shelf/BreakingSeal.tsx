import React, { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SealDrawing } from '../onboarding/components/WaxSeal';

/** The wax the user pressed at the start of the year. It cracks down the middle, and the halves fall. */
export function BreakingSeal({ size, onBreak }: { size: number; onBreak: () => void }) {
  const reducedMotion = useReducedMotion();
  const press = useSharedValue(0);
  const apart = useSharedValue(0);
  const done = useRef(false);

  const breakIt = () => {
    if (done.current) return;
    done.current = true;
    press.value = withSequence(withTiming(1, { duration: 70 }), withTiming(0, { duration: 60 }));
    apart.value = withTiming(1, { duration: reducedMotion ? 0 : 950, easing: Easing.in(Easing.quad) });
    onBreak();
  };

  const whole = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.08 * press.value }] }));
  const half = (side: -1 | 1) => () => {
    'worklet';
    const t = apart.value;
    // First a crack, then they drop.
    const crack = Math.min(1, t * 6);
    return {
      opacity: 1 - Math.max(0, t - 0.75) * 4,
      transform: [
        { translateX: side * (crack * 5 + t * 34) },
        { translateY: Math.max(0, t - 0.12) ** 2 * 420 },
        { rotate: `${side * (crack * 4 + t * 52)}deg` },
      ],
    };
  };
  const left = useAnimatedStyle(half(-1));
  const right = useAnimatedStyle(half(1));

  return (
    <Pressable
      onPress={breakIt}
      hitSlop={20}
      accessibilityRole="button"
      accessibilityLabel="Wax seal"
      accessibilityHint="Breaks it and opens the jar"
      testID="year-seal"
    >
      <Animated.View style={[{ width: size, height: size }, whole]}>
        <Animated.View style={[styles.half, { width: size / 2, height: size, left: 0 }, left]}>
          <SealDrawing size={size} />
        </Animated.View>
        <Animated.View style={[styles.half, { width: size / 2, height: size, left: size / 2 }, right]}>
          <View style={{ marginLeft: -size / 2 }}>
            <SealDrawing size={size} />
          </View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({ half: { position: 'absolute', top: 0, overflow: 'hidden' } });
