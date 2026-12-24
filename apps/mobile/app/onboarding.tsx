import React, { useEffect, useState } from 'react';
import { View, StyleSheet, AccessibilityInfo } from 'react-native';
import { useRouter } from 'expo-router';
import { useDb } from '../src/providers/DbProvider';
import { useOnboarding, ONBOARDING_STEPS } from '../src/features/onboarding';
import { useBackup } from '../src/features/backup/useBackup';
import { OnboardingScreen } from '../src/features/onboarding/components/OnboardingScreen';

/**
 * Onboarding entry point — 6-screen animated introduction sequence.
 * Managed by useOnboarding hook. Persists completion via PreferencesRepository.
 */
export default function OnboardingRoute() {
  const router = useRouter();
  const db = useDb();
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    // Check reduced motion preference
    AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => sub.remove();
  }, []);

  const { currentStep, totalSteps, isLastStep, advance, skip, complete } =
    useOnboarding({
      db,
      onComplete: () => {
        router.replace('/(tabs)/jar');
        router.push('/add-note');
      },
      onSkip: () => {
        // Skip intentionally: send to jar, not add-note
        router.replace('/(tabs)/jar');
      },
    });

  const { restore } = useBackup();
  const step = ONBOARDING_STEPS[currentStep];

  return (
    <View style={styles.root}>
      <OnboardingScreen
        step={step}
        currentIndex={currentStep}
        totalSteps={totalSteps}
        isLastStep={isLastStep}
        reducedMotion={reducedMotion}
        onAdvance={advance}
        onSkip={skip}
        onComplete={complete}
        onRestore={async () => {
          if (await restore()) skip();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F5F0E8',
  },
});
