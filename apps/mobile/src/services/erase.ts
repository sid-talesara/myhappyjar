import { router } from 'expo-router';
import { deleteAllData, type DatabaseClient } from '@myhappyjar/core';
import { notifyDataChanged } from '../db/changes';
import { clearPin } from '../features/lock/pin';
import { deleteExports } from './exportFile';
import { deleteAllMedia } from './media';

/** Erases notes, jars, media, exports, preferences and the PIN, then returns to the welcome. */
export async function eraseEverything(db: DatabaseClient): Promise<void> {
  deleteAllData(db);
  deleteAllMedia();
  deleteExports();
  await clearPin();
  notifyDataChanged();
  router.replace('/onboarding');
}
