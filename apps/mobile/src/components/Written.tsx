import React, { useEffect, useState } from 'react';
import { StyleSheet, View, type TextStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { Text, type TextVariant } from '@myhappyjar/ui';
import { playWriting } from '../services/sound';

/** How fast the pen moves, in points a millisecond, and how long it lifts between words. */
const PEN_SPEED = 0.42;
const LIFT = 45;

interface WrittenProps {
  children: string;
  variant?: TextVariant;
  color?: string;
  /** Milliseconds before the pen starts. */
  delay?: number;
  style?: TextStyle;
}

/** A line that is written out word by word, centered. Changing the words writes them again. */
export function Written({ children, variant = 'voice', color, delay = 0, style }: WrittenProps) {
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={children.replace(/\n/g, ' ')}>
      <Lines key={children} {...{ variant, color, delay, style }}>
        {children}
      </Lines>
    </View>
  );
}

function Lines({ children, variant, color, delay = 0, style }: WrittenProps) {
  const reducedMotion = useReducedMotion();
  const lines = children.split('\n').map((line) => line.split(' '));
  const count = lines.flat().length;
  const [widths, setWidths] = useState<Record<number, number>>({});
  const measured = Object.keys(widths).length === count;

  let index = 0;
  let start = delay;
  return (
    <>
      {lines.map((words, row) => (
        <View key={row} style={styles.line}>
          {words.map((word) => {
            const at = index++;
            const width = widths[at] ?? 0;
            const begin = start;
            const duration = width / PEN_SPEED;
            start += duration + LIFT;
            const text = (
              <Text variant={variant} color={color} numberOfLines={1} style={style}>
                {word}
              </Text>
            );
            return (
              <View key={at} style={styles.word}>
                {/* Holds the place, so that nothing moves while the line is written. */}
                <View
                  style={styles.unseen}
                  onLayout={({ nativeEvent }) =>
                    setWidths((known) => (known[at] ? known : { ...known, [at]: nativeEvent.layout.width || 1 }))
                  }
                >
                  {text}
                </View>
                {measured && (
                  <Word width={width} delay={begin} duration={reducedMotion ? 0 : duration}>
                    {text}
                  </Word>
                )}
              </View>
            );
          })}
        </View>
      ))}
    </>
  );
}

interface WordProps {
  width: number;
  delay: number;
  duration: number;
  children: React.ReactNode;
}

function Word({ width, delay, duration, children }: WordProps) {
  const shown = useSharedValue(0);
  useEffect(() => {
    if (duration === 0) {
      shown.value = width + 14;
      return;
    }
    // The last letters lean past the end of the word, so it uncovers a little more than its width.
    shown.value = withDelay(delay, withTiming(width + 14, { duration, easing: Easing.linear }));
    const pen = setTimeout(() => playWriting('jar'), delay);
    return () => clearTimeout(pen);
    // Each word is written once. New words come with a new component.
  }, []);
  const uncovered = useAnimatedStyle(() => ({ width: shown.value }));
  return (
    <Animated.View style={[styles.ink, uncovered]}>
      <View style={{ width: width + 14 }}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 9 },
  word: { flexDirection: 'row' },
  unseen: { opacity: 0 },
  ink: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
});
