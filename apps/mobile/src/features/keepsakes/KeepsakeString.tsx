import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { KEEPSAKE_KINDS, type Keepsake, type KeepsakeKind } from '@myhappyjar/core';
import { Sketch, Text, colors, penStroke } from '@myhappyjar/ui';
import { playSound } from '../../services/sound';
import { formatDate } from '../../services/dates';
import { KEEPSAKES } from './keepsakes';

const SIZE = 66;
const SAG = 13;
const DROP = 12;

/** How far the string has sagged at `t`, from 0 to 1 across. */
const sagAt = (t: number) => 5 + SAG * 4 * t * (1 - t);

export function Twine({ width, sag = sagAt, height }: { width: number; sag?: (t: number) => number; height: number }) {
  const strands = useMemo(
    () =>
      [0, 2.6].map((down, i) => {
        const points: number[] = [];
        for (let step = 0; step <= 14; step++) points.push((width * step) / 14, sag(step / 14) + down);
        return penStroke(points, { width: 2.8, seed: 4 + i * 3, wobble: 0.7 });
      }),
    [width, sag],
  );
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Path d={strands[0]} fill="#A87850" />
      <Path d={strands[1]} fill="#CC9E6B" />
    </Svg>
  );
}

interface KeepsakeStringProps {
  keepsakes: Keepsake[];
  /** Also shows, in faint pencil, what this jar may still get. */
  filling: boolean;
}

/** One jar's keepsakes in a row. Tap one to set it swinging. */
export function KeepsakeString({ keepsakes, filling }: KeepsakeStringProps) {
  const [width, setWidth] = useState(0);
  const kinds = filling ? KEEPSAKE_KINDS : keepsakes.map(({ kind }) => kind);
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.root}>
      {width > 0 && <Twine width={width} height={SAG + 14} />}
      {kinds.map((kind, i) => (
        <Slot
          key={kind}
          kind={kind}
          earned={keepsakes.find((keepsake) => keepsake.kind === kind)}
          top={sagAt((i + 0.5) / kinds.length)}
        />
      ))}
    </View>
  );
}

function Slot({ kind, earned, top }: { kind: KeepsakeKind; earned?: Keepsake; top: number }) {
  const { drawing, tint, name, label } = KEEPSAKES[kind];
  const reducedMotion = useReducedMotion();
  const swing = useSharedValue(0);
  const hanging = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value}deg` }] }));
  const push = () => {
    playSound('glass');
    if (reducedMotion) return;
    swing.value = withSequence(
      withTiming(15, { duration: 130 }),
      withSpring(0, { damping: 3.2, stiffness: 90, mass: 0.7 }),
    );
  };
  return (
    <Pressable
      style={styles.slot}
      disabled={!earned}
      onPress={push}
      accessible
      accessibilityLabel={earned ? `${name}. ${label}, ${formatDate(earned.earned_on)}` : `${label}, still to come`}
    >
      <View style={styles.space}>
        <Animated.View style={[styles.hanging, { marginTop: top }, hanging]}>
          <View style={[styles.thread, !earned && styles.faint]} />
          <Sketch name={drawing} size={SIZE} color={earned ? colors.ink : `${colors.ink}3A`} wash={earned && tint} />
        </Animated.View>
      </View>
      <Text variant="caption" style={styles.center} color={earned ? colors.ink : colors.inkMuted}>
        {label}
      </Text>
      {earned && kind !== 'year' && (
        <Text variant="caption" style={styles.center} color={colors.inkMuted}>
          {shortDate(earned.earned_on)}
        </Text>
      )}
    </Pressable>
  );
}

const shortDate = (key: string) =>
  new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const styles = StyleSheet.create({
  root: { flexDirection: 'row', justifyContent: 'space-around' },
  slot: { flex: 1, maxWidth: 110, alignItems: 'center' },
  // As tall for every keepsake, so that the labels line up however far the string sags.
  space: { height: SIZE + DROP + SAG + 10 },
  hanging: { alignItems: 'center', transformOrigin: 'top' },
  thread: { width: 2, height: DROP, marginBottom: -4, backgroundColor: '#A87850' },
  faint: { opacity: 0.35 },
  center: { textAlign: 'center' },
});
