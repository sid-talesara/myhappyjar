import { useState, useCallback } from 'react';
import { PreferencesRepository } from '@myhappyjar/core';
import type { DatabaseClient } from '@myhappyjar/core';
import { TOTAL_STEPS } from './content';

export interface UseOnboardingOptions {
  db: DatabaseClient;
  onComplete: () => void;
  onSkip: () => void;
}

export interface UseOnboardingReturn {
  currentStep: number;
  totalSteps: number;
  isLastStep: boolean;
  advance: () => void;
  skip: () => void;
  complete: () => void;
}

export function useOnboarding({
  db,
  onComplete,
  onSkip,
}: UseOnboardingOptions): UseOnboardingReturn {
  const [currentStep, setCurrentStep] = useState(0);

  const repo = new PreferencesRepository(db);

  const persistCompleted = useCallback(() => {
    try {
      repo.update({ onboarding_completed: 1 });
    } catch (e) {
      // Preferences row may not exist in test env — swallow gracefully
      console.warn('[onboarding] Could not persist completion:', e);
    }
  }, [db]);

  const advance = useCallback(() => {
    // complete() handles the final step
    setCurrentStep((prev) => Math.min(prev + 1, TOTAL_STEPS - 1));
  }, []);

  const skip = useCallback(() => {
    persistCompleted();
    onSkip();
  }, [persistCompleted, onSkip]);

  const complete = useCallback(() => {
    persistCompleted();
    onComplete();
  }, [persistCompleted, onComplete]);

  return {
    currentStep,
    totalSteps: TOTAL_STEPS,
    isLastStep: currentStep === TOTAL_STEPS - 1,
    advance,
    skip,
    complete,
  };
}
