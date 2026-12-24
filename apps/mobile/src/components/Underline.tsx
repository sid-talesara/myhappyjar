import React, { useEffect } from 'react';
import type { ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SketchLine, colors } from '@myhappyjar/ui';
import { SOFT, SWAP_MS } from '../theme/motion';

/** A pen line drawn from left to right under what was just chosen. */
export function Underline({ seed, style }: { seed: number; style?: ViewStyle }) {
  const drawn = useSharedValue(0);
  useEffect(() => {
    drawn.value = withTiming(1, { duration: SWAP_MS + 40, easing: SOFT });
  }, [drawn]);
  const drawing = useAnimatedStyle(() => ({ transform: [{ scaleX: drawn.value }] }));
  return (
    <Animated.View style={[style, { transformOrigin: 'left' }, drawing]} pointerEvents="none">
      <SketchLine color={colors.ink} lineWidth={2.4} seed={seed} />
    </Animated.View>
  );
}
