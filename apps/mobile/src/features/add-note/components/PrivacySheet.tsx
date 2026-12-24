import React, { useEffect } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, SlideInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Sketch, SketchBox, Text, colors } from '@myhappyjar/ui';
import { SOFT } from '../../../theme/motion';

/** Shown once, when the first note is in the jar and there is something to keep private. */
export function PrivacySheet({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onDone();
      return true;
    });
    return () => subscription.remove();
  }, [onDone]);

  return (
    <View style={styles.root} accessibilityViewIsModal>
      <Animated.View entering={FadeIn.duration(200)} style={styles.scrim} />
      <Animated.View entering={reducedMotion ? FadeIn : SlideInDown.duration(320).easing(SOFT)}>
        <SketchBox
          fill={colors.paper}
          radius={22}
          seed={6}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 24 }]}
        >
          <Sketch name="phoneHeart" size={124} wash={colors.noteColors.terracotta} />
          <Text variant="voice" style={styles.title} accessibilityRole="header">
            {'Just between\nyou and your jar'}
          </Text>
          <Text variant="body" style={styles.body}>
            Your notes, photos and recordings stay on this phone, unless you share one yourself. There’s no account, and
            nothing is ever sent to us.
          </Text>
          <Text variant="body" color={colors.inkMuted} style={styles.body}>
            If you’d like a copy in case the phone is lost, save a backup in Settings.
          </Text>
          <Button size="lg" label="Good to know" onPress={onDone} style={styles.button} />
        </SketchBox>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(44, 35, 26, 0.28)' },
  // Runs past the other edges, so only the top looks hand-cut.
  sheet: {
    marginHorizontal: -3,
    marginBottom: -16,
    paddingHorizontal: 28,
    paddingTop: 26,
    alignItems: 'center',
    gap: 12,
  },
  title: { textAlign: 'center' },
  body: { textAlign: 'center' },
  button: { minWidth: 260, marginTop: 8 },
});
