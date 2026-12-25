import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import type { KeepsakeKind } from '@myhappyjar/core';
import { touch } from '../../../services/haptics';
import { measureOnScreen } from '../../../services/screen';
import { fitJar } from '../layout';
import type { SceneView } from '../scene/JarScene';
import { clamp01 } from '../scene/math';
import { JarCanvas, noteLooks, type JarNote, type JarPainter } from './JarCanvas';
import { NamePicture } from './NamePicture';
import { JarStill } from './JarStill';
import { PhoneLean } from './PhoneLean';

const RADIANS_PER_POINT = 0.0085;
const MAX_TILT = 0.2;
/** Share of the spin that is left after one second of coasting. */
const FRICTION = 0.06;
/** The lid and its thread take up this much of the jar's height. */
const LID = 0.2;
/** Finger travel that takes the lid all the way off, and how much of it is enough. */
const LID_REACH = 150;
const ENOUGH = 0.3;
/** The light crosses the glass once when the jar comes into view. */
const SWEEP_SECONDS = 1.8;
/** Now and then the light crosses the glass and the string stirs, so that a resting jar is not a picture. */
const STIRS_EVERY_MS = 14_000;

const nothing = () => {};
const NONE: KeepsakeKind[] = [];
const nearestTurn = (angle: number) => Math.round(angle / (Math.PI * 2)) * Math.PI * 2;

interface LiveJarProps {
  notes: JarNote[];
  year: number;
  /** The name on the tag. */
  owner?: string | null;
  /** What hangs on the string. */
  keepsakes?: KeepsakeKind[];
  onKeepsake?: () => void;
  onTag?: () => void;
  onPress?: () => void;
  /** The lid was pulled off. It goes back on when the screen is shown again. */
  onOpen?: () => void;
  accessibilityHint?: string;
  /** Reports the jar's place on screen whenever it changes. */
  /** The jar, or the picture that stands in for it, can be seen. */
  onShown?: () => void;
  onPlaced?: (rect: { x: number; y: number; width: number; height: number }) => void;
  /** Points above this view that the lid may be lifted into. */
  overhead?: number;
}

/**
 * The glass jar, filling its parent. Drag to turn it, or pull its lid. The light and the notes
 * shift a little when the phone is tilted. It is only redrawn when something moves, so a jar
 * on a still phone costs no battery.
 */
export function LiveJar(props: LiveJarProps) {
  const { keepsakes = NONE, onKeepsake, onTag } = props;
  const { notes, year, owner = null, onPress, onOpen, accessibilityHint, onPlaced, onShown, overhead = 0 } = props;
  const reducedMotion = useReducedMotion();
  const root = useRef<View>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [painter, setPainter] = useState<JarPainter | null>(null);
  const [name, setName] = useState<TexImageSource | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [inView, setInView] = useState(false);
  const opacity = useSharedValue(0);
  const opened = useRef<() => void>(nothing);
  opened.current = onOpen ?? nothing;
  const shown = useRef<() => void>(nothing);
  shown.current = onShown ?? nothing;

  const motion = useRef({
    spin: 0,
    tilt: 0,
    velocity: 0,
    lean: 0,
    leanTo: 0,
    lid: 0,
    lidTo: 0,
    /** Seconds since the light began to cross. */
    sweep: SWEEP_SECONDS,
    held: false,
    /** Turning back to the front while another screen is over it, where a new note's jar will end. */
    facing: false,
    frame: 0,
    last: 0,
  });

  /** Kept outside the gesture, which is made anew whenever the screen is drawn again. */
  const drag = useRef({
    from: { spin: 0, tilt: 0 },
    beganOnLid: false,
    /** A drag that begins on the lid and goes sideways still turns the jar. */
    moves: null as 'lid' | 'jar' | null,
    pulled: false,
  });

  const jar = useMemo(() => size && fitJar(size.width, size.height), [size]);
  const view = useCallback((): SceneView | null => {
    if (!size || !jar) return null;
    const { spin, tilt, lean, lid, sweep } = motion.current;
    const crossing = clamp01(sweep / SWEEP_SECONDS);
    return {
      width: size.width,
      height: size.height + overhead,
      layout: { ...jar, bottom: jar.bottom + overhead },
      spin,
      tilt,
      lean,
      lid,
      gleam: lean - Math.sin(crossing * Math.PI) * 1.1,
    };
  }, [size, jar, overhead]);
  const paint = useCallback(() => {
    const now = view();
    if (painter && now) painter.paint(now);
  }, [painter, view]);

  /** Moves everything on until it has come to rest. */
  const run = useCallback(() => {
    const m = motion.current;
    const step = (now: number) => {
      const elapsed = Math.min(0.05, Math.max(0, now - m.last) / 1000);
      m.last = now;
      if (!m.held) {
        m.spin += m.velocity * elapsed;
        m.velocity *= FRICTION ** elapsed;
        if (m.facing) m.spin += (nearestTurn(m.spin) - m.spin) * (1 - Math.exp(-elapsed * 8));
        m.tilt *= 0.02 ** elapsed;
        const before = m.lid;
        m.lid += (m.lidTo - m.lid) * (1 - Math.exp(-elapsed * 9));
        if (Math.abs(m.lidTo - m.lid) < 0.004) m.lid = m.lidTo;
        if (before > 0.62 !== m.lid > 0.62 && m.lidTo === 1) opened.current();
      }
      m.lean += (m.leanTo - m.lean) * (1 - Math.exp(-elapsed * 7));
      m.sweep = Math.min(SWEEP_SECONDS, m.sweep + elapsed);
      paint();
      const moving =
        Math.abs(m.velocity) > 0.03 ||
        (m.facing && Math.abs(nearestTurn(m.spin) - m.spin) > 0.002) ||
        Math.abs(m.tilt) > 0.002 ||
        m.lid !== m.lidTo ||
        Math.abs(m.leanTo - m.lean) > 0.004 ||
        m.sweep < SWEEP_SECONDS;
      m.frame = moving && !m.held ? requestAnimationFrame(step) : 0;
    };
    if (m.frame) return;
    m.last = performance.now();
    m.frame = requestAnimationFrame(step);
  }, [paint]);

  const stop = useCallback(() => {
    cancelAnimationFrame(motion.current.frame);
    motion.current.frame = 0;
  }, []);

  useEffect(() => {
    if (!painter) return;
    painter.scene.setYear(year);
    painter.scene.setName(name);
    painter.scene.setNotes(noteLooks(notes));
    painter.scene.setKeepsakes(keepsakes);
    opacity.value = withTiming(1, { duration: 200 });
    paint();
    if (jar) shown.current();
  }, [painter, notes, year, name, keepsakes, paint, opacity, jar]);

  useEffect(() => {
    if (unavailable) shown.current();
  }, [unavailable]);

  useEffect(() => {
    if (!inView || !painter || reducedMotion) return;
    const timer = setInterval(() => {
      const m = motion.current;
      if (m.held || m.frame || m.lidTo !== 0) return;
      m.sweep = 0;
      m.lean += 0.16;
      run();
    }, STIRS_EVERY_MS);
    return () => clearInterval(timer);
  }, [inView, painter, reducedMotion, run]);

  // Something new on the string swings until it hangs still.
  const hung = useRef(keepsakes.length);
  useEffect(() => {
    const isNew = keepsakes.length > hung.current;
    hung.current = keepsakes.length;
    if (!isNew || reducedMotion) return;
    motion.current.lean = 1;
    run();
  }, [keepsakes, reducedMotion, run]);

  // A frame that is already on its way would draw with the old size or scene.
  useEffect(() => {
    if (motion.current.frame) {
      stop();
      run();
    }
    return stop;
  }, [run, stop]);

  useFocusEffect(
    useCallback(() => {
      const m = motion.current;
      setInView(true);
      m.facing = false;
      if (m.lid > 0.4) {
        touch();
      }
      m.lidTo = 0;
      if (!reducedMotion) m.sweep = 0;
      run();
      return () => {
        setInView(false);
        m.facing = true;
        m.velocity = 0;
        run();
      };
    }, [reducedMotion, run]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') paint();
    });
    return () => subscription.remove();
  }, [paint]);

  const lean = useCallback(
    (amount: number) => {
      motion.current.leanTo = amount;
      run();
    },
    [run],
  );

  const canOpen = Boolean(onOpen);
  const gesture = useMemo(() => {
    const m = motion.current;
    const d = drag.current;
    const lidEnds = jar ? jar.bottom - jar.height * (1 - LID) : 0;
    const paintSoon = () => {
      stop();
      m.frame = requestAnimationFrame(() => {
        m.frame = 0;
        paint();
      });
    };
    const pan = Gesture.Pan()
      .runOnJS(true)
      .minDistance(6)
      .onBegin((event) => {
        d.beganOnLid = canOpen && event.y < lidEnds;
        d.moves = null;
        d.pulled = false;
      })
      .onStart(() => {
        stop();
        m.held = true;
        d.from = { spin: m.spin, tilt: m.tilt };
      })
      .onUpdate((event) => {
        if (!d.moves) {
          const up = -event.translationY;
          if (Math.hypot(up, event.translationX) < 3) return;
          d.moves = d.beganOnLid && up > Math.abs(event.translationX) ? 'lid' : 'jar';
          if (d.moves === 'lid') {
            touch();
          }
        }
        if (d.moves === 'lid') {
          m.lid = Math.min(0.6, clamp01(-event.translationY / LID_REACH));
          d.pulled = m.lid > ENOUGH || event.velocityY < -600;
        } else {
          m.spin = d.from.spin + event.translationX * RADIANS_PER_POINT;
          m.tilt = Math.max(-MAX_TILT / 2, Math.min(MAX_TILT, d.from.tilt + event.translationY * 0.0015));
        }
        paintSoon();
      })
      .onFinalize((event) => {
        if (!m.held) return;
        m.held = false;
        stop();
        if (d.moves === 'lid') {
          m.lidTo = d.pulled ? 1 : 0;
          if (!d.pulled) {
            touch();
          }
        } else m.velocity = reducedMotion ? 0 : event.velocityX * RADIANS_PER_POINT;
        run();
      });
    const tap = Gesture.Tap()
      .runOnJS(true)
      .enabled(Boolean(onPress))
      .onEnd((event, success) => {
        if (!success) return;
        if (canOpen && event.y < lidEnds) {
          touch();
          m.lidTo = 1;
          run();
          return;
        }
        const now = view();
        if (now && onKeepsake && painter?.scene.keepsakeAt(now, event.x, event.y + overhead)) {
          touch();
          onKeepsake();
          return;
        }
        if (now && onTag && painter?.scene.tagAt(now, event.x, event.y + overhead)) {
          onTag();
          return;
        }
        touch();
        onPress?.();
      });
    return Gesture.Exclusive(pan, tap);
  }, [jar, view, painter, overhead, paint, run, stop, onPress, onKeepsake, onTag, canOpen, reducedMotion]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize({ width, height });
    measureOnScreen(root, ({ x, y }) => onPlaced?.({ x, y, width, height }));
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
        {inView && painter && !reducedMotion && <PhoneLean onChange={lean} />}
        {unavailable && size && <JarStill count={notes.length} height={size.height} />}
        {!unavailable && size && (
          <Animated.View style={[styles.canvas, { top: -overhead }, fade]} pointerEvents="none">
            <JarCanvas onReady={setPainter} onUnavailable={() => setUnavailable(true)} />
          </Animated.View>
        )}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  canvas: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
