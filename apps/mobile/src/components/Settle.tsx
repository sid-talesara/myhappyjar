import React, { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { SETTLE_MS, SOFT } from '../theme/motion';

const APART_MS = 45;
/** Further down it is not seen arriving, and scrolling should never wait for it. */
const LAST = 5;

interface SettleProps {
  /** Its place among things that arrive together. */
  order?: number;
  /** Milliseconds before the first of them. */
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** Comes to rest where it belongs, once, when it is first shown. */
export function Settle({ order = 0, delay = 0, style, children }: SettleProps) {
  const reducedMotion = useReducedMotion();
  const moves = order <= LAST;
  const here = useSharedValue(moves ? 0 : 1);
  useEffect(() => {
    if (moves) here.value = withDelay(delay + order * APART_MS, withTiming(1, { duration: SETTLE_MS, easing: SOFT }));
  }, []);
  const settling = useAnimatedStyle(() => ({
    opacity: here.value,
    transform: [{ translateY: reducedMotion ? 0 : (1 - here.value) * 8 }],
  }));
  return <Animated.View style={[style, settling]}>{children}</Animated.View>;
}
