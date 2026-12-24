import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { playSound, playWriting } from '../../../services/sound';
import { CHALK } from '../../../theme/lamp';
import { Circle, pathThrough, steadyCircle, type Point } from '../circle';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const CLOUD = { width: 92, height: 58 };
/** An outline of a cloud, on a 92 by 58 grid. */
const CLOUD_LINE =
  'M20 47C8 47 4 39 7 32C9 26 15 24 20 25C20 13 30 6 40 8C47 9 52 13 54 19C63 14 75 18 77 28C85 28 89 34 87 40C85 46 80 48 73 47C55 49 36 48 19 47';

interface JarCircleProps {
  /** The middle of the jar, and how far the circle reaches around it. */
  middle: Point;
  across: number;
  down: number;
  onDrawn: () => void;
}

/**
 * The user draws a chalk line around their jar. Then a cloud drifts up to it, bumps against the
 * line, and has to go away again.
 */
export function JarCircle({ middle, across, down, onDrawn }: JarCircleProps) {
  const reducedMotion = useReducedMotion();
  const circle = useRef(new Circle(middle)).current;
  const guide = useMemo(() => steadyCircle(middle, across, down), [middle.x, middle.y, across, down]);
  const guidePath = useMemo(() => pathThrough(guide), [guide]);
  const length = Math.PI * 2 * Math.sqrt((across ** 2 + down ** 2) / 2) * 1.05;

  const [line, setLine] = useState('');
  const [drawn, setDrawn] = useState(false);
  const [touched, setTouched] = useState(false);
  const done = useRef(false);

  // A piece of chalk goes round on its own, to show the way.
  const going = useSharedValue(0);
  useEffect(() => {
    if (touched) {
      cancelAnimation(going);
      return;
    }
    going.value = withDelay(
      900,
      withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.quad) }), -1, false),
    );
  }, [going, touched]);
  const guideProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - going.value) }));

  const bright = useSharedValue(0);
  const cloud = useSharedValue(0);
  const finish = (points: Point[]) => {
    if (done.current) return;
    done.current = true;
    circle.points = points;
    setTouched(true);
    setLine(pathThrough(points, true));
    setDrawn(true);
    playSound('crease3', 0.6);
    bright.value = withSequence(withTiming(1, { duration: 200 }), withTiming(0.25, { duration: 900 }));
    if (!reducedMotion) {
      cloud.value = withDelay(
        1300,
        withSequence(
          withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }),
          withTiming(0.86, { duration: 220, easing: Easing.out(Easing.quad) }),
          withTiming(1, { duration: 420, easing: Easing.in(Easing.quad) }),
          withTiming(-0.1, { duration: 1700, easing: Easing.inOut(Easing.quad) }),
        ),
      );
      setTimeout(() => playSound('tap', 0.8), 2740);
      setTimeout(() => playSound('tap', 0.5), 3400);
    }
    onDrawn();
  };
  const finishing = useRef(finish);
  finishing.current = finish;

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .runOnJS(true)
      .minDistance(3)
      .onBegin(({ x, y }) => {
        if (!done.current) circle.start({ x, y });
      })
      .onUpdate(({ x, y }) => {
        if (done.current) return;
        setTouched(true);
        const round = circle.add({ x, y });
        setLine(pathThrough(circle.points));
        playWriting();
        if (round) finishing.current(circle.points);
      })
      .onFinalize(() => {
        if (done.current) return;
        if (circle.nearlyRound) finishing.current(circle.points);
        else {
          setLine('');
          setTouched(false);
        }
      });
    const tap = Gesture.Tap()
      .runOnJS(true)
      .onEnd((_event, success) => {
        if (success) finishing.current(guide);
      });
    return Gesture.Exclusive(pan, tap);
  }, [circle, guide]);

  const glow = useAnimatedProps(() => ({ strokeOpacity: bright.value * 0.5 }));
  const cloudY = middle.y - down * 0.86 - CLOUD.height / 2;
  const from = middle.x * 2 + 30;
  const against = drawn ? circle.edgeAt(cloudY + CLOUD.height / 2) + 2 : from;
  const drifting = useAnimatedStyle(() => ({
    transform: [
      { translateX: from + (against - from) * cloud.value },
      { translateY: cloudY + Math.sin(cloud.value * 5) * 4 },
      // It squashes a little against the line.
      { scaleX: 1 - Math.max(0, cloud.value - 0.95) * 2.4 },
    ],
  }));

  return (
    <View style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        {!touched && (
          <AnimatedPath
            d={guidePath}
            fill="none"
            stroke={CHALK}
            strokeOpacity={0.34}
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={`${length} ${length}`}
            animatedProps={guideProps}
          />
        )}
        {line !== '' && (
          <>
            <AnimatedPath
              d={line}
              fill="none"
              stroke={CHALK}
              strokeWidth={14}
              strokeLinejoin="round"
              animatedProps={glow}
            />
            <Path d={line} fill="none" stroke={CHALK} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </Svg>
      <Animated.View style={[styles.cloud, drifting]} pointerEvents="none">
        <Svg width={CLOUD.width} height={CLOUD.height}>
          <Path d={CLOUD_LINE} fill="#3A2F26" stroke={CHALK} strokeWidth={2.4} strokeLinecap="round" />
        </Svg>
      </Animated.View>
      {!drawn && (
        <GestureDetector gesture={gesture}>
          <View
            style={StyleSheet.absoluteFill}
            collapsable={false}
            accessible
            accessibilityRole="button"
            accessibilityLabel="Draw a circle around your jar"
            onAccessibilityTap={() => finish(guide)}
            testID="jar-circle"
          />
        </GestureDetector>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cloud: { position: 'absolute', left: 0, top: 0, ...CLOUD, transformOrigin: 'left' },
});
