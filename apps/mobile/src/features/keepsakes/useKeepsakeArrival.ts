import { useCallback } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import type { KeepsakeKind } from '@myhappyjar/core';

/** Long enough to see the jar first. */
const PAUSE = 1100;

/** Presents a keepsake that has been earned but not yet hung up, once the screen is in view. */
export function useKeepsakeArrival(year: number, kind: KeepsakeKind | null): void {
  const router = useRouter();
  useFocusEffect(
    useCallback(() => {
      if (!kind) return;
      const timer = setTimeout(
        () => router.push({ pathname: '/keepsake', params: { year: String(year), kind } }),
        PAUSE,
      );
      return () => clearTimeout(timer);
    }, [kind, year, router]),
  );
}
