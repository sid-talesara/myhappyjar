import React from 'react';
import { Pressable, type ViewStyle } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { playSound } from '../../services/sound';
import type { KeepsakeKind } from '@myhappyjar/core';
import { JarStill } from '../jar';

const LIFT = 16;

interface ShelvedJarProps {
  year: number;
  count: number;
  height: number;
  keepsakes: KeepsakeKind[];
  /** A jar that is still filling is only rocked. An open one is taken off the shelf. */
  open: boolean;
  onPress: () => void;
  style?: ViewStyle;
}

export function ShelvedJar({ year, count, height, keepsakes, open, onPress, style }: ShelvedJarProps) {
  const reducedMotion = useReducedMotion();
  const lift = useSharedValue(0);
  const rock = useSharedValue(0);

  const press = () => {
    playSound('tap');
    if (reducedMotion) {
      onPress();
      return;
    }
    if (!open) {
      rock.value = withSequence(
        withTiming(-3.5, { duration: 90 }),
        withTiming(2.5, { duration: 130 }),
        withSpring(0, { damping: 7, stiffness: 180 }),
      );
      onPress();
      return;
    }
    lift.value = withSequence(
      withTiming(1, { duration: 210 }, (finished) => {
        if (finished) runOnJS(onPress)();
      }),
      // Back on the shelf by the time the user returns.
      withDelay(500, withTiming(0, { duration: 200 })),
    );
  };

  const held = useAnimatedStyle(() => ({
    transform: [
      { translateY: -LIFT * lift.value },
      { rotate: `${rock.value - 2.5 * lift.value}deg` },
      { scale: 1 + 0.07 * lift.value },
    ],
  }));

  return (
    <Pressable
      style={style}
      onPress={press}
      accessibilityRole="button"
      accessibilityLabel={`${year} jar, ${count} moments, ${open ? 'open' : 'still filling'}`}
    >
      <Animated.View style={[{ transformOrigin: 'bottom' }, held]}>
        <JarStill count={count} height={height} keepsakes={keepsakes} />
      </Animated.View>
    </Pressable>
  );
}
