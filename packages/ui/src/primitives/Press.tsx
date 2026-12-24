import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, type PressableProps, type ViewStyle } from 'react-native';
import { motionCurves, motionDurations } from '../tokens/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const SOFT = Easing.bezier(...motionCurves.easeOut);

let still = false;
AccessibilityInfo.isReduceMotionEnabled()
  .then((on) => (still = on))
  .catch(() => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => (still = on));

export interface PressProps extends Omit<PressableProps, 'style'> {
  style?: ViewStyle | (ViewStyle | false | undefined)[];
  /** How small it gets. Large things give less than small ones. */
  give?: number;
}

/** Anything that can be pressed. It gives a little under the finger, like paper on a table. */
export function Press({ style, give = 0.97, onPressIn, onPressOut, disabled, ...props }: PressProps) {
  const down = useRef(new Animated.Value(0)).current;
  const to = (toValue: number, duration: number) =>
    Animated.timing(down, { toValue, duration, easing: SOFT, useNativeDriver: true }).start();
  // Something disabled while it is held would stay down.
  useEffect(() => {
    if (disabled) down.setValue(0);
  }, [disabled, down]);

  const scale = down.interpolate({ inputRange: [0, 1], outputRange: [1, still ? 1 : give] });
  const opacity = down.interpolate({ inputRange: [0, 1], outputRange: [1, 0.82] });
  return (
    <AnimatedPressable
      disabled={disabled}
      {...props}
      onPressIn={(event) => {
        to(1, motionDurations.press);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        to(0, motionDurations.release);
        onPressOut?.(event);
      }}
      style={[style, { opacity, transform: [{ scale }] }]}
    />
  );
}
