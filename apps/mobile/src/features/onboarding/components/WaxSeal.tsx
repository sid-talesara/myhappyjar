import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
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
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { penStroke, washShape } from '@myhappyjar/ui';
import { QUIET_CHALK } from '../../../theme/lamp';

const HOLD_MS = 900;
const SOFT = Easing.inOut(Easing.quad);
/** How far the stamp goes down to reach the wax. */
const DOWN = 58;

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
    bow: penStroke(at([41, 48, 41, 39, 45, 33, 50, 31.5, 55, 33, 59, 39, 59, 48]), {
      width: 3 * unit,
      seed: 3,
    }),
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

const STAMP = 132;
const drawStamp = () => {
  const at = (points: number[]) => points.map((value) => (value * STAMP) / 100);
  const parts = [
    {
      shape: at([42, 40, 58, 40, 57, 62, 62, 74, 38, 74, 43, 62, 42, 40]),
      fill: '#A97B3A',
      seed: 3,
    },
    {
      shape: at([36, 8, 50, 3, 64, 8, 70, 20, 66, 33, 57, 40, 43, 40, 34, 33, 30, 20, 36, 8]),
      fill: '#7C4A2B',
      seed: 5,
    },
    {
      shape: at([24, 75, 50, 73, 76, 75, 80, 86, 76, 96, 50, 98, 24, 96, 20, 86, 24, 75]),
      fill: '#D6A552',
      seed: 7,
    },
  ].map(({ shape, fill, seed }) => ({
    fill,
    body: washShape(shape, 3),
    line: penStroke(shape, { width: 2.4, seed, closed: true }),
  }));
  return {
    parts,
    shines: [
      { d: penStroke(at([40, 16, 44, 11, 51, 9]), { width: 3, seed: 2 }), fill: '#C98F62' },
      { d: penStroke(at([30, 82, 44, 80]), { width: 3, seed: 4 }), fill: '#F6DDA2' },
    ],
  };
};

/** A brass stamp with a wooden knob, seen from the side. */
function Stamp() {
  const { parts, shines } = useMemo(drawStamp, []);
  return (
    <Svg width={STAMP} height={STAMP}>
      {parts.map(({ fill, body, line }) => (
        <React.Fragment key={fill}>
          <Path d={body} fill={fill} />
          <Path d={line} fill="#2A1A10" />
        </React.Fragment>
      ))}
      {shines.map(({ d, fill }) => (
        <Path key={fill} d={d} fill={fill} />
      ))}
    </Svg>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const WAX = 118;
const RING = 78;
const ROUND = 2 * Math.PI * RING;
const LAMP = '#F7C98A';

/** The room the seal and its stamp take up. `middle` is how far down the middle of the wax is. */
export const SEAL_ROOM = { width: 200, height: 272, middle: 172 };

interface WaxSealProps {
  /** The stamp is being held down. */
  onPress: () => void;
  /** The stamp has left its mark. */
  onPressed: () => void;
}

/** Warm wax under a brass stamp. Holding the stamp down until the ring is full leaves the mark of a lock. */
export function WaxSeal({ onPress, onPressed }: WaxSealProps) {
  const reducedMotion = useReducedMotion();
  const [stamped, setStamped] = useState(false);
  const holding = useRef<ReturnType<typeof setTimeout> | null>(null);
  const releasedAt = useRef(0);
  const held = useSharedValue(0);
  const lifted = useSharedValue(0);
  const spread = useSharedValue(1);
  const waiting = useSharedValue(0);

  useEffect(() => {
    // It dips toward the wax now and then, to show where it goes.
    if (!reducedMotion) {
      waiting.value = withDelay(1200, withRepeat(withTiming(1, { duration: 900, easing: SOFT }), -1, true));
    }
    return () => {
      if (holding.current) clearTimeout(holding.current);
    };
  }, [reducedMotion, waiting]);

  const stamp = () => {
    if (stamped) return;
    holding.current = null;
    cancelAnimation(waiting);
    waiting.value = 0;
    held.value = 1;
    spread.value = withSequence(withTiming(0.9, { duration: 80 }), withSpring(1, { damping: 9, stiffness: 160 }));
    lifted.value = withDelay(120, withTiming(1, { duration: reducedMotion ? 0 : 520, easing: SOFT }));
    setStamped(true);
    onPressed();
  };
  const hold = () => {
    if (stamped || holding.current) return;
    onPress();
    held.value = withTiming(1, { duration: HOLD_MS, easing: Easing.linear });
    holding.current = setTimeout(stamp, HOLD_MS);
  };
  const release = () => {
    releasedAt.current = Date.now();
    if (!holding.current) return;
    clearTimeout(holding.current);
    holding.current = null;
    held.value = withTiming(0, { duration: 260 });
  };
  /** A screen reader's tap comes without a finger going down first. */
  const tapped = () => {
    if (!holding.current && Date.now() - releasedAt.current > 300) stamp();
  };

  const wax = useAnimatedStyle(() => ({ transform: [{ scale: spread.value }] }));
  const stampStyle = useAnimatedStyle(() => {
    const down = Math.min(1, held.value * 2.5);
    return {
      opacity: 1 - lifted.value,
      transform: [
        {
          translateY: reducedMotion ? DOWN : Math.max(down * DOWN, waiting.value * 9) - lifted.value * 110,
        },
      ],
    };
  });
  const ringStyle = useAnimatedStyle(() => ({ opacity: 1 - lifted.value }));
  const filling = useAnimatedProps(() => ({ strokeDashoffset: ROUND * (1 - held.value) }));

  return (
    <Pressable
      onPressIn={hold}
      onPressOut={release}
      onPress={tapped}
      onAccessibilityTap={stamp}
      // A thumb pressed down hard moves a little.
      pressRetentionOffset={40}
      disabled={stamped}
      style={SEAL_ROOM}
      accessibilityRole="button"
      accessibilityLabel="Stamp"
      accessibilityHint="Seals the jar. Your notes stay only on this phone."
      testID="wax-seal"
    >
      <Animated.View style={[styles.ring, ringStyle]} pointerEvents="none">
        <Svg width={SEAL_ROOM.width} height={SEAL_ROOM.width}>
          <Circle cx={100} cy={100} r={RING + 14} fill={LAMP} opacity={0.1} />
          <Circle cx={100} cy={100} r={RING} fill={LAMP} opacity={0.14} />
          <Circle
            {...{ cx: 100, cy: 100, r: RING, fill: 'none', stroke: QUIET_CHALK, strokeWidth: 2.5 }}
            strokeDasharray="3 8"
            strokeLinecap="round"
          />
          <AnimatedCircle
            {...{ cx: 100, cy: 100, r: RING, fill: 'none', stroke: LAMP, strokeWidth: 5 }}
            strokeDasharray={`${ROUND} ${ROUND}`}
            transform="rotate(-90 100 100)"
            animatedProps={filling}
          />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.wax, wax]} pointerEvents="none">
        <SealDrawing size={WAX} stamped={stamped} />
      </Animated.View>
      <Animated.View style={[styles.stamp, stampStyle]} pointerEvents="none">
        <Stamp />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', left: 0, top: SEAL_ROOM.middle - SEAL_ROOM.width / 2 },
  wax: { position: 'absolute', left: (SEAL_ROOM.width - WAX) / 2, top: SEAL_ROOM.middle - WAX / 2 },
  stamp: { position: 'absolute', left: (SEAL_ROOM.width - STAMP) / 2, top: 0 },
});
