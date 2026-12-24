import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { penStroke, washShape } from '@myhappyjar/ui';

const PRESS_MS = 420;

/** A pool of wax with an uneven edge. */
function pool(size: number, spread: number, seed: number): number[] {
  const points: number[] = [];
  for (let i = 0; i <= 14; i++) {
    const angle = ((i % 14) / 14) * Math.PI * 2;
    const reach = spread * (1 + 0.075 * Math.sin(angle * 3 + seed) + 0.05 * Math.sin(angle * 5 + seed * 2));
    points.push(size / 2 + Math.cos(angle) * reach, size / 2 + Math.sin(angle) * reach);
  }
  return points;
}

function drawSeal(size: number) {
  const unit = size / 100;
  const at = (points: number[]) => points.map((value) => value * unit);
  const ring: number[] = [];
  for (let i = 0; i <= 12; i++) {
    const angle = (i / 12) * Math.PI * 2 + 0.4;
    ring.push(50 + Math.cos(angle) * 28, 50 + Math.sin(angle) * 28);
  }
  const edge = pool(size, 42 * unit, 2);
  return {
    wax: washShape(edge, 3),
    edge: penStroke(edge, { width: 2.2, seed: 4, closed: true }),
    ring: penStroke(at(ring), { width: 2, seed: 7, closed: true }),
    dish: washShape(at(ring), 3),
    shine: penStroke(at([18, 40, 25, 27, 37, 18]), { width: 3.4, seed: 9 }),
    // A padlock whose keyhole is a heart
    body: washShape(at([37, 48, 50, 47, 63, 48, 64, 58, 62, 68, 50, 69, 38, 68, 36, 58, 37, 48]), 3),
    bow: penStroke(at([41, 48, 41, 39, 45, 33, 50, 31.5, 55, 33, 59, 39, 59, 48]), { width: 3 * unit, seed: 3 }),
    heart: washShape(
      at([50, 65, 45, 59.5, 44.5, 55.5, 47.5, 53.5, 50, 56, 52.5, 53.5, 55.5, 55.5, 55, 59.5, 50, 65]),
      2,
    ),
  };
}

export function SealDrawing({ size, stamped = true }: { size: number; stamped?: boolean }) {
  const paths = useMemo(() => drawSeal(size), [size]);
  return (
    <Svg width={size} height={size}>
      <Path d={paths.wax} fill="#C4573A" />
      {stamped && (
        <>
          <Path d={paths.dish} fill="#A8432B" />
          <Path d={paths.ring} fill="#7E2D1B" />
          <Path d={paths.bow} fill="#F3C9A9" />
          <Path d={paths.body} fill="#F3C9A9" />
          <Path d={paths.heart} fill="#A8432B" />
        </>
      )}
      <Path d={paths.shine} fill="#F0A284" />
      <Path d={paths.edge} fill="#5E2114" />
    </Svg>
  );
}

interface WaxSealProps {
  size: number;
  /** The thumb is on the wax. */
  onPress: () => void;
  /** The stamp has reached the wax. */
  onPressed: () => void;
}

/** Warm wax to press with a thumb. It spreads under the finger and keeps the mark of a lock. */
export function WaxSeal({ size, onPress, onPressed }: WaxSealProps) {
  const reducedMotion = useReducedMotion();
  const [stamped, setStamped] = useState(false);
  const pressing = useRef(false);
  const spread = useSharedValue(reducedMotion ? 1 : 0.72);

  const press = () => {
    if (pressing.current) return;
    pressing.current = true;
    onPress();
    spread.value = withSequence(
      withTiming(0.62, { duration: PRESS_MS, easing: Easing.out(Easing.quad) }),
      withSpring(1, { damping: 9, stiffness: 160 }),
    );
    setTimeout(
      () => {
        setStamped(true);
        onPressed();
      },
      reducedMotion ? 0 : PRESS_MS,
    );
  };

  const shape = useAnimatedStyle(() => ({ transform: [{ scale: spread.value }] }));
  return (
    <Pressable
      onPressIn={press}
      onPress={press}
      hitSlop={16}
      disabled={stamped}
      accessibilityRole="button"
      accessibilityLabel="Wax seal"
      accessibilityHint="Seals the jar. Your notes stay only on this phone."
      testID="wax-seal"
    >
      <Animated.View style={[styles.wax, shape]}>
        <SealDrawing size={size} stamped={stamped} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({ wax: { transformOrigin: 'center' } });
