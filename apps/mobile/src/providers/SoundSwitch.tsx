import { useEffect } from 'react';
import { PreferencesRepository } from '@myhappyjar/core';
import { useDataVersion } from '../db/changes';
import { setSoundOn } from '../services/sound';
import { setHapticsOn } from '../services/haptics';
import { useDb } from './DbProvider';

/** Keeps sounds and vibration in step with the switches in Settings. */
export function SoundSwitch() {
  const db = useDb();
  useDataVersion();
  const preferences = new PreferencesRepository(db).get();
  const sound = Boolean(preferences?.sound_enabled);
  const haptics = Boolean(preferences?.haptics_enabled);
  useEffect(() => setSoundOn(sound), [sound]);
  useEffect(() => setHapticsOn(haptics), [haptics]);
  return null;
}
