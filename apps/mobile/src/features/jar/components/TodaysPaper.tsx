import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import type { Note } from '@myhappyjar/core';
import { Sketch, SketchLine, SketchSheet, Text, colors } from '@myhappyjar/ui';
import { playSound } from '../../../services/sound';

const PULL = 34;

interface TodaysPaperProps {
  /** Today's note, once it is written. */
  note: Note | null;
  onPress: () => void;
}

/** A sheet of paper waiting under the jar. Tap it or pull it up to write. */
export function TodaysPaper({ note, onPress }: TodaysPaperProps) {
  const reducedMotion = useReducedMotion();
  const raised = useSharedValue(0);
  const color = note?.color ?? 'cream';

  const gesture = useMemo(() => {
    const open = () => {
      playSound('slide');
      onPress();
    };
    const settle = () => (raised.value = withSpring(0, { damping: 14, stiffness: 170 }));
    const pull = Gesture.Pan()
      .runOnJS(true)
      .activeOffsetY([-8, 8])
      .onUpdate(({ translationY }) => {
        if (!reducedMotion) raised.value = translationY < 0 ? Math.max(-60, translationY * 0.7) : translationY * 0.15;
      })
      .onEnd(({ translationY }) => {
        if (translationY < -PULL) open();
      })
      .onFinalize(settle);
    const tap = Gesture.Tap()
      .runOnJS(true)
      .onEnd((_event, success) => {
        if (success) open();
      });
    return Gesture.Exclusive(pull, tap);
  }, [onPress, raised, reducedMotion]);

  const lifted = useAnimatedStyle(() => ({ transform: [{ translateY: raised.value }, { rotate: '-0.8deg' }] }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={lifted}
        accessible
        accessibilityRole="button"
        accessibilityLabel={note ? 'Edit today’s note' : 'Add today’s note'}
        onAccessibilityTap={onPress}
        testID="todays-paper"
      >
        <SketchSheet fill={colors.noteColors[color]} pencil={colors.notePencils[color]} seed={3} style={styles.paper}>
          <View style={styles.words}>
            <Text variant="note" color={note ? colors.ink : `${colors.ink}B0`} numberOfLines={1}>
              {note ? note.text.replace(/\s+/g, ' ') : 'Write it down…'}
            </Text>
            <SketchLine color={`${colors.ink}33`} lineWidth={1.1} seed={2} />
          </View>
          <Sketch name="pencil" size={30} wash={colors.accentSoft} />
        </SketchSheet>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  paper: { flexDirection: 'row', alignItems: 'center', gap: 14, height: 76, paddingHorizontal: 20 },
  words: { flex: 1, gap: 2 },
});
