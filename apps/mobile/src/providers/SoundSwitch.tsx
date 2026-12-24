import { useEffect } from 'react';
import { PreferencesRepository } from '@myhappyjar/core';
import { useDataVersion } from '../db/changes';
import { setSoundOn } from '../services/sound';
import { useDb } from './DbProvider';

/** Keeps the app's sounds in step with the switch in Settings. */
export function SoundSwitch() {
  const db = useDb();
  useDataVersion();
  const on = Boolean(new PreferencesRepository(db).get()?.sound_enabled);
  useEffect(() => setSoundOn(on), [on]);
  return null;
}
