import React, { useEffect, useState } from 'react';
import { Image, StyleSheet } from 'react-native';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import * as SplashScreen from 'expo-splash-screen';
import { colors } from '@myhappyjar/ui';
import { useScreenSize } from '../hooks/useScreenSize';
import { flightTo, onArrival, SPLASH, type FirstScreen } from '../services/arrival';
import { ARRIVE_MS, SETTLE_MS, SOFT } from '../theme/motion';

/** Nobody waits longer than this for a picture. */
const PATIENCE_MS = 1500;
/** The drawn jar is in place by now. Only then does the real one show through, so two jars are never seen apart. */
const THERE = 0.84;

/**
 * Takes over from the phone's splash screen with the same picture in the same place. When the first
 * screen is ready, the drawn jar grows into the real one. The screen under it can be used at once.
 */
export function Arrival() {
  const window = useScreenSize();
  const reducedMotion = useReducedMotion();
  const [there, setThere] = useState<FirstScreen | null>(null);
  const [gone, setGone] = useState(false);
  const leaving = useSharedValue(0);

  useEffect(() => {
    const stop = onArrival(setThere);
    const enough = setTimeout(() => setThere((screen) => screen ?? { jar: null }), PATIENCE_MS);
    return () => {
      stop();
      clearTimeout(enough);
    };
  }, []);

  const jar = reducedMotion ? null : there?.jar;
  useEffect(() => {
    if (!there) return;
    leaving.value = withTiming(1, { duration: jar ? ARRIVE_MS : SETTLE_MS, easing: SOFT }, (finished) => {
      if (finished) runOnJS(setGone)(true);
    });
  }, [there]);

  const { scaleX, scaleY, x, y } = jar ? flightTo(jar, window) : { scaleX: 1, scaleY: 1, x: 0, y: 0 };
  const paper = useAnimatedStyle(() => ({
    opacity: interpolate(leaving.value, jar ? [0.8, 0.96] : [0, 1], [1, 0], 'clamp'),
  }));
  const picture = useAnimatedStyle(() => {
    const left = 1 - Math.min(1, leaving.value / THERE);
    const flown = 1 - left * left;
    return {
      opacity: interpolate(leaving.value, jar ? [0.86, 0.995] : [0, 1], [1, 0], 'clamp'),
      transform: [
        { translateX: x * flown },
        { translateY: y * flown },
        { scaleX: 1 + (scaleX - 1) * flown },
        { scaleY: 1 + (scaleY - 1) * flown },
      ],
    };
  });

  if (gone) return null;
  return (
    <Animated.View style={styles.root} pointerEvents="none" aria-hidden>
      <Animated.View style={[styles.paper, paper]} />
      <Animated.View style={picture}>
        <Image
          source={require('../../assets/splash.png')}
          style={styles.picture}
          fadeDuration={0}
          // The two pictures are the same, so the change cannot be seen.
          onLoadEnd={() => void SplashScreen.hideAsync()}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  paper: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg },
  picture: { width: SPLASH.size, height: SPLASH.size },
});
