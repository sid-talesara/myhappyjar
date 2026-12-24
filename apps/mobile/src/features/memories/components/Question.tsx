import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RevealReasonKey } from '@myhappyjar/core';
import { Button, Sketch, Text, type DrawingName } from '@myhappyjar/ui';
import { Written } from '../../../components/Written';
import { CHALK, QUIET_CHALK } from '../../../theme/lamp';

interface Need {
  reason: RevealReasonKey;
  label: string;
  drawing: DrawingName;
  tint: string;
  /** What the jar says as the notes roll out. */
  greeting: string;
}

const NEEDS: Need[] = [
  {
    reason: 'need_comfort',
    label: 'Some comfort',
    drawing: 'cup',
    tint: '#B9714B',
    greeting: 'Something to hold on to.',
  },
  {
    reason: 'life_feels_heavy',
    label: 'It’s a hard day',
    drawing: 'rain',
    tint: '#5F87A8',
    greeting: 'There were good days too.',
  },
  {
    reason: 'celebrate_progress',
    label: 'To celebrate',
    drawing: 'party',
    tint: '#C99A2E',
    greeting: 'Look what you’ve had.',
  },
  {
    reason: 'want_perspective',
    label: 'Some perspective',
    drawing: 'hills',
    tint: '#6F9A6A',
    greeting: 'From further back.',
  },
];

/** Milliseconds until the question is written and the answers begin to appear. */
const WRITTEN_AFTER = 1300;
/** The chosen drawing lifts for a moment before the jar tips. */
const LIFT_MS = 340;
const SOFT = Easing.out(Easing.cubic);

/** The open jar asks one thing before it tips. The answer decides what rolls out. */
export function Question({ onAnswer }: { onAnswer: (reason: RevealReasonKey, greeting: string | null) => void }) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [chosen, setChosen] = useState<RevealReasonKey | null>(null);
  const answered = useRef(false);

  const answer = (reason: RevealReasonKey, greeting: string | null) => {
    if (answered.current) return;
    answered.current = true;
    setChosen(reason);
    setTimeout(() => onAnswer(reason, greeting), reducedMotion ? 0 : LIFT_MS);
  };
  const after = (order: number) => (reducedMotion ? 0 : WRITTEN_AFTER + order * 90);

  return (
    <>
      <View style={[styles.question, { top: Math.max(insets.top + 44, height * 0.085) }]} pointerEvents="none">
        <Written color={CHALK} delay={500}>
          {'What do you need\nright now?'}
        </Written>
      </View>
      <View style={[styles.answers, { top: height * 0.585 }]} pointerEvents="box-none">
        <View style={styles.needs}>
          {NEEDS.map(({ reason, label, drawing, tint, greeting }, order) => (
            <Settling
              key={reason}
              delay={after(order)}
              state={chosen === null ? 'waiting' : chosen === reason ? 'chosen' : 'left'}
              style={styles.need}
            >
              <Pressable
                onPress={() => answer(reason, greeting)}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityHint="Tips the jar"
                style={({ pressed }) => [styles.press, pressed && styles.pressed]}
              >
                <Sketch name={drawing} size={46} color={CHALK} wash={tint} />
                <Text variant="note" color={CHALK} style={styles.label}>
                  {label}
                </Text>
              </Pressable>
            </Settling>
          ))}
        </View>
        <Settling delay={after(NEEDS.length + 2)} state={chosen === null ? 'waiting' : 'left'}>
          <Button
            variant="ghost"
            label="Just open it"
            onPress={() => answer('unasked', null)}
            textStyle={styles.quiet}
          />
        </Settling>
      </View>
    </>
  );
}

interface SettlingProps {
  delay: number;
  state: 'waiting' | 'chosen' | 'left';
  style?: ViewStyle;
  children: React.ReactNode;
}

/** Settles onto the table after a while. Later it lifts if it was chosen, and fades if it was not. */
function Settling({ delay, state, style, children }: SettlingProps) {
  const here = useSharedValue(0);
  const lift = useSharedValue(0);
  const fade = useSharedValue(1);
  useEffect(() => {
    here.value = withDelay(delay, withTiming(1, { duration: 420, easing: SOFT }));
  }, []);
  useEffect(() => {
    if (state === 'chosen') lift.value = withTiming(1, { duration: 260, easing: SOFT });
    if (state === 'left') fade.value = withTiming(0.12, { duration: 200 });
  }, [state, lift, fade]);
  const moving = useAnimatedStyle(() => ({
    opacity: here.value * fade.value,
    transform: [{ translateY: (1 - here.value) * 10 - lift.value * 6 }, { scale: 1 + lift.value * 0.06 }],
  }));
  return <Animated.View style={[style, moving]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  question: { position: 'absolute', left: 24, right: 24 },
  answers: { position: 'absolute', left: 20, right: 20, alignItems: 'center', gap: 6 },
  needs: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', maxWidth: 420 },
  need: { width: '50%' },
  press: { alignItems: 'center', gap: 2, paddingVertical: 8, minHeight: 92 },
  pressed: { opacity: 0.6 },
  label: { textAlign: 'center' },
  quiet: { color: QUIET_CHALK, fontSize: 15 },
});
