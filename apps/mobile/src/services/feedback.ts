import * as Haptics from 'expo-haptics';
import { PreferencesRepository, type DatabaseClient } from '@myhappyjar/core';
import { playSound } from './sound';

/** The moment a note touches the pile: a light tap and a soft sound, if enabled. */
export function noteLanded(db: DatabaseClient, notesInJar: number): void {
  const preferences = new PreferencesRepository(db).get();
  if (preferences?.haptics_enabled) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }
  playSound(notesInJar > 1 ? 'pile' : 'glass');
}
