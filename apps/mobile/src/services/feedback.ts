import * as Haptics from 'expo-haptics';
import { PreferencesRepository, type DatabaseClient } from '@myhappyjar/core';
import { playGlassContactSound } from '../features/add-note/services/sound';

/** The moment a note touches the pile: a light tap and a soft glass sound, if enabled. */
export function noteLanded(db: DatabaseClient): void {
  const preferences = new PreferencesRepository(db).get();
  if (preferences?.haptics_enabled) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }
  void playGlassContactSound(Boolean(preferences?.sound_enabled));
}
