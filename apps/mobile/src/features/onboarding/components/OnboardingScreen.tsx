import React, { useMemo } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Text, Button } from '@myhappyjar/ui';
import { OnboardingPagination } from './OnboardingPagination';
import { NOTE_COLORS } from '@myhappyjar/core';
import { LiveJar, type JarNote } from '../../jar';
import type { OnboardingStep, StepVisual } from '../content';

const COLORS = {
  bg: '#F5F0E8',
  ink: '#2C231A',
  inkMuted: '#7A6E64',
  accentWarm: '#C4673A',
};

/** The jar fills across the introduction, then empties for the user's own first note. */
const NOTES_IN_SCENE: Record<StepVisual, number> = {
  'jar-empty': 0,
  'jar-one-note': 1,
  'jar-filling': 40,
  'jar-private': 110,
  'jar-veiled': 240,
  'jar-hero': 0,
};

const SAMPLE_NOTES: JarNote[] = Array.from({ length: 240 }, (_, i) => ({
  id: i + 1,
  color: NOTE_COLORS[(i * 5 + Math.floor(i / 4)) % NOTE_COLORS.length],
}));

interface OnboardingScreenProps {
  step: OnboardingStep;
  currentIndex: number;
  totalSteps: number;
  isLastStep: boolean;
  reducedMotion: boolean;
  onAdvance: () => void;
  onSkip: () => void;
  onComplete: () => void;
  /** Offered on the first step, for someone moving from another phone. */
  onRestore: () => void;
}

/**
 * Shared layout for all onboarding screens.
 * Visual area: top 55%. Copy + pagination + CTA: bottom 45%.
 * Transition: fade + 16px y-translate, 220ms ease-out (reduced-motion: fade only, 120ms).
 */
export function OnboardingScreen({
  step,
  currentIndex,
  totalSteps,
  isLastStep,
  reducedMotion,
  onAdvance,
  onSkip,
  onComplete,
  onRestore,
}: OnboardingScreenProps) {
  const contentOpacity = useSharedValue(0);
  const contentTranslateY = useSharedValue(16);
  // Guard against re-entrant CTA calls (gesture system spurious events, double-tap, etc.)
  const ctaPendingRef = React.useRef(false);

  React.useEffect(() => {
    // Reset before animating in
    contentOpacity.value = 0;
    contentTranslateY.value = reducedMotion ? 0 : 16;

    if (!reducedMotion) {
      contentOpacity.value = withTiming(1, {
        duration: 220,
        easing: Easing.out(Easing.cubic),
      });
      contentTranslateY.value = withTiming(0, {
        duration: 220,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      contentOpacity.value = withTiming(1, { duration: 120 });
    }
  }, [step.id, reducedMotion]);

  const contentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentTranslateY.value }],
  }));

  const handleCTA = () => {
    // Guard: drop duplicate/spurious activations (e.g. from gesture handler init).
    if (ctaPendingRef.current) return;
    ctaPendingRef.current = true;
    // Release after one frame so the next intentional tap is accepted.
    requestAnimationFrame(() => {
      ctaPendingRef.current = false;
    });

    if (isLastStep) {
      onComplete();
    } else {
      onAdvance();
    }
  };

  const notes = useMemo(() => SAMPLE_NOTES.slice(0, NOTES_IN_SCENE[step.visual]), [step.visual]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Skip button — top right, not on last step */}
        {!isLastStep && (
          <TouchableOpacity
            style={styles.skipButton}
            onPress={onSkip}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityLabel="Skip onboarding"
            accessibilityRole="button"
          >
            <Text variant="caption" color={COLORS.inkMuted}>
              Skip
            </Text>
          </TouchableOpacity>
        )}

        {/* Visual area — top 55%. NOT tappable: CTA button is the sole advance trigger. */}
        <View
          style={styles.visualArea}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <LiveJar
            notes={notes}
            year={new Date().getFullYear()}
            headroom={0.29}
            drop={step.visual === 'jar-one-note'}
          />
        </View>

        {/* Copy + pagination + CTA — bottom 45% */}
        <Animated.View style={[styles.copyArea, contentStyle]}>
          <Text
            variant="display"
            style={styles.title}
            accessibilityRole="header"
            accessibilityLabel={step.title}
          >
            {step.title}
          </Text>
          <Text variant="body" color={COLORS.inkMuted} style={styles.body}>
            {step.body}
          </Text>

          <View style={styles.paginationRow}>
            <OnboardingPagination total={totalSteps} current={currentIndex} />
          </View>

          <Button
            label={step.cta}
            variant="primary"
            size="lg"
            onPress={handleCTA}
            style={styles.ctaButton}
            accessibilityLabel={step.cta}
            accessibilityRole="button"
          />
          {currentIndex === 0 && <Button variant="ghost" label="I have a backup" onPress={onRestore} />}
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
  },
  skipButton: {
    // Top-right corner, outside flex flow
    position: 'absolute',
    top: 12,
    right: 0,
    zIndex: 10,
    paddingVertical: 10,
    paddingHorizontal: 4,
    minWidth: 44,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  // Top 55% — visual
  visualArea: {
    flex: 55,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: -24,
  },
  // Bottom 45% — copy, pagination, CTA
  copyArea: {
    flex: 45,
    justifyContent: 'flex-end',
    paddingBottom: 32,
    gap: 14,
  },
  title: {
    // display token: Lora 500 30pt. 40 lineHeight for breathing room.
    lineHeight: 40,
  },
  body: {
    // DM Sans 400 16pt. Generous line-height for onboarding readability.
    lineHeight: 26,
    fontSize: 16,
  },
  paginationRow: {
    marginBottom: 2,
  },
  ctaButton: {
    borderRadius: 8,
  },
});
