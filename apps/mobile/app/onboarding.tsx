import React, { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { PreferencesRepository } from '@myhappyjar/core';
import { useBackup } from '../src/features/backup/useBackup';
import { Introduction } from '../src/features/onboarding';
import { useDb } from '../src/providers/DbProvider';

export default function OnboardingRoute() {
  const router = useRouter();
  const db = useDb();
  const { restore } = useBackup();

  const goHome = useCallback(() => {
    new PreferencesRepository(db).update({ onboarding_completed: 1 });
    router.replace('/(tabs)/jar');
  }, [db, router]);

  return (
    <Introduction
      onArrive={goHome}
      onSkip={goHome}
      onRestore={async () => {
        if (await restore()) goHome();
      }}
    />
  );
}
