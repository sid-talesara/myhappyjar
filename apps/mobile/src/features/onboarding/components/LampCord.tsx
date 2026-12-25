import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { boxPoints, penStroke, washShape } from '@myhappyjar/ui';

const WIDTH = 60;
const BEAD = 46;
const PULLED = 46;
/** Cord above the top of the screen, which comes into view when it is pulled. */
const SPARE = 100;

interface LampCordProps {
  /** How far the cord hangs from the top of the screen. */
  length: number;
  onPull: () => void;
}

/** A lamp's pull cord with a wooden bead. Pull it down and let go, or tap it. */
export function LampCord({ length, onPull }: LampCordProps) {
  const reducedMotion = useReducedMotion();
  const pull = useSharedValue(0);
  const sway = useSharedValue(0);
  const gone = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    const swing = { duration: 1500, easing: Easing.inOut(Easing.sin) };
    sway.value = withRepeat(withSequence(withTiming(2.4, swing), withTiming(-2.4, swing)), -1, true);
    return () => cancelAnimation(sway);
  }, [reducedMotion, sway]);

  const gesture = useMemo(() => {
    const light = () => {
      'worklet';
      gone.value = withTiming(1, { duration: 700, easing: Easing.in(Easing.quad) });
      runOnJS(onPull)();
    };
    const drag = Gesture.Pan()
      .onUpdate((event) => {
        // It gives easily at first, then goes tight.
        pull.value = event.translationY > 0 ? 90 * (1 - Math.exp(-event.translationY / 70)) : 0;
      })
      .onEnd(() => {
        const lit = pull.value > PULLED;
        pull.value = withSpring(0, { damping: 9, stiffness: 190 });
        if (lit) light();
      });
    const tap = Gesture.Tap().onEnd(() => {
      pull.value = withSequence(
        withTiming(PULLED + 10, { duration: 170 }),
        withSpring(0, { damping: 9, stiffness: 190 }),
      );
      light();
    });
    return Gesture.Exclusive(drag, tap);
  }, [gone, onPull, pull]);

  const hanging = useAnimatedStyle(() => ({
    opacity: 1 - gone.value,
    transform: [{ translateY: pull.value - gone.value * 60 }, { rotate: `${sway.value}deg` }],
  }));

  const paths = useMemo(() => {
    const x = WIDTH / 2;
    const bead = boxPoints(26, 32, 13, 1, 4).map((v, i) => (i % 2 ? v + length : v + x - 13));
    return {
      cord: penStroke([x, -SPARE, x - 1.5, length * 0.4, x + 1, length * 0.8, x, length + 1], { width: 1.8, seed: 3 }),
      wood: washShape(bead, 3),
      bead: penStroke(bead, { width: 2, seed: 5, closed: true }),
      grain: penStroke([x - 7, length + 12, x, length + 15, x + 7, length + 12], { width: 1.2, seed: 6 }),
    };
  }, [length]);

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[styles.root, { height: SPARE + length + BEAD + 30, transformOrigin: 'top' }, hanging]}
        accessible
        accessibilityRole="button"
        accessibilityLabel="Lamp cord"
        accessibilityHint="Turns on the light"
        onAccessibilityTap={onPull}
        testID="lamp-cord"
      >
        <Svg width={WIDTH} height={SPARE + length + BEAD} viewBox={`0 ${-SPARE} ${WIDTH} ${SPARE + length + BEAD}`}>
          <Path d={paths.cord} fill="#CDB795" />
          <Path d={paths.wood} fill="#E0A85B" />
          <Path d={paths.bead} fill="#F5E8D1" />
          <Path d={paths.grain} fill="#7A4E1E" />
        </Svg>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: -SPARE, right: '18%', width: WIDTH, alignItems: 'center' },
});
