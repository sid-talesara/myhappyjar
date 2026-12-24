import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { playSound } from '../../../services/sound';
import { fitJar } from '../layout';
import { BEATS } from '../scene/ritual';
import { JarCanvas, noteLooks, type JarNote, type JarPainter } from './JarCanvas';
import { NamePicture } from './NamePicture';
import { JarStill } from './JarStill';

const RADIANS_PER_POINT = 0.0085;
const MAX_TILT = 0.2;
/** Share of the spin that is left after one second of coasting. */
const FRICTION = 0.06;

interface LiveJarProps {
  notes: JarNote[];
  year: number;
  /** The name on the tag. */
  owner?: string | null;
  onPress?: () => void;
  accessibilityHint?: string;
  /** Reports the canvas's place on screen whenever it changes. */
  onPlaced?: (rect: { x: number; y: number; width: number; height: number }) => void;
  /** Share of the height kept clear above the jar, for the lid to lift into. */
  headroom?: number;
  /** Play the newest note falling in. */
  drop?: boolean;
}

/**
 * The glass jar, filling its parent. Drag to turn it. It is only redrawn when something
 * changes, so a jar left on screen costs no battery.
 */
export function LiveJar({
  notes,
  year,
  owner = null,
  onPress,
  accessibilityHint,
  onPlaced,
  headroom = 0,
  drop = false,
}: LiveJarProps) {
  const reducedMotion = useReducedMotion();
  const root = useRef<View>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [painter, setPainter] = useState<JarPainter | null>(null);
  const [name, setName] = useState<TexImageSource | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const motion = useRef({ spin: 0, tilt: 0, velocity: 0, frame: 0, last: 0 });
  const opacity = useSharedValue(0);

  const paint = useCallback(() => {
    if (!painter || !size) return;
    const { spin, tilt } = motion.current;
    const above = size.height * headroom;
    const fit = fitJar(size.width, size.height - above);
    painter.paint({ ...size, layout: { ...fit, bottom: fit.bottom + above }, spin, tilt });
  }, [painter, size, headroom]);

  useEffect(() => {
    if (!painter) return;
    painter.scene.setYear(year);
    painter.scene.setName(name);
    const looks = noteLooks(notes);
    opacity.value = withTiming(1, { duration: 200 });
    if (!drop || reducedMotion || !size || notes.length === 0) {
      painter.scene.setNotes(looks);
      paint();
      return;
    }
    const newest = notes.length - 1;
    const from = { x: size.width * 0.14, y: -size.height, width: size.width * 0.72, height: size.width * 0.38 };
    painter.scene.setNotes(looks, newest);
    painter.scene.startRitual({ index: newest, look: looks[newest], from, inPlace: true });
    let time: number = BEATS.lidOff;
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      time += Math.min(1 / 20, Math.max(0, now - last) / 1000);
      last = now;
      painter.scene.setRitualTime(time);
      paint();
      if (time < BEATS.end) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      painter.scene.endRitual();
    };
  }, [painter, notes, year, name, paint, opacity, drop, reducedMotion, size]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') paint();
    });
    return () => subscription.remove();
  }, [paint]);

  useEffect(() => () => cancelAnimationFrame(motion.current.frame), []);

  const gesture = useMemo(() => {
    const m = motion.current;
    const coast = (now: number) => {
      const elapsed = Math.min(0.05, (now - m.last) / 1000);
      m.last = now;
      m.spin += m.velocity * elapsed;
      m.velocity *= FRICTION ** elapsed;
      m.tilt *= 0.02 ** elapsed;
      paint();
      if (Math.abs(m.velocity) > 0.03 || Math.abs(m.tilt) > 0.002) m.frame = requestAnimationFrame(coast);
    };
    let from = { spin: 0, tilt: 0 };
    const pan = Gesture.Pan()
      .runOnJS(true)
      .minDistance(6)
      .onStart(() => {
        cancelAnimationFrame(m.frame);
        from = { spin: m.spin, tilt: m.tilt };
      })
      .onUpdate((event) => {
        m.spin = from.spin + event.translationX * RADIANS_PER_POINT;
        m.tilt = Math.max(-MAX_TILT / 2, Math.min(MAX_TILT, from.tilt + event.translationY * 0.0015));
        cancelAnimationFrame(m.frame);
        m.frame = requestAnimationFrame(paint);
      })
      .onFinalize((event) => {
        cancelAnimationFrame(m.frame);
        m.velocity = reducedMotion ? 0 : event.velocityX * RADIANS_PER_POINT;
        m.last = performance.now();
        m.frame = requestAnimationFrame(coast);
      });
    const tap = Gesture.Tap()
      .runOnJS(true)
      .enabled(Boolean(onPress))
      .onEnd((_event, success) => {
        if (!success) return;
        playSound('tap');
        onPress?.();
      });
    return Gesture.Exclusive(pan, tap);
  }, [paint, onPress, reducedMotion]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize({ width, height });
    root.current?.measureInWindow((x, y) => onPlaced?.({ x, y, width, height }));
  };

  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <GestureDetector gesture={gesture}>
      <View
        ref={root}
        style={styles.root}
        collapsable={false}
        onLayout={handleLayout}
        testID="jar"
        accessible
        accessibilityRole={onPress ? 'button' : 'image'}
        accessibilityLabel={`Your ${year} jar, holding ${notes.length} ${notes.length === 1 ? 'moment' : 'moments'}`}
        accessibilityHint={accessibilityHint}
        onAccessibilityTap={onPress}
      >
        <NamePicture name={owner} onReady={setName} />
        {unavailable && size && <JarStill count={notes.length} height={size.height} />}
        {!unavailable && size && (
          <Animated.View style={[StyleSheet.absoluteFill, fade]}>
            <JarCanvas onReady={setPainter} onUnavailable={() => setUnavailable(true)} />
          </Animated.View>
        )}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
});
