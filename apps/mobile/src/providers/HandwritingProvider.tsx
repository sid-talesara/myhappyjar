import React, { useMemo } from 'react';
import { PreferencesRepository } from '@myhappyjar/core';
import { ThemeProvider, withHandwriting } from '@myhappyjar/ui';
import { useDataVersion } from '../db/changes';
import { useDb } from './DbProvider';

/** Puts the user's words, and the jar's, in the handwriting chosen in Settings. */
export function HandwritingProvider({ children }: { children: React.ReactNode }) {
  const db = useDb();
  useDataVersion();
  const chosen = new PreferencesRepository(db).get()?.handwriting;
  const theme = useMemo(() => withHandwriting(chosen), [chosen]);
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}
