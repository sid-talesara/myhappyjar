import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { buildExport, toDateKey, type DatabaseClient } from '@myhappyjar/core';

/** Writes a JSON backup to the cache and opens the system share sheet with it. */
export async function shareExport(db: DatabaseClient): Promise<void> {
  const file = new File(Paths.cache, `my-happy-jar-${toDateKey(new Date())}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(buildExport(db), null, 2));
  try {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
  } finally {
    // Android share targets may still be reading the file; the next export replaces it.
    if (process.env.EXPO_OS === 'ios' && file.exists) file.delete();
  }
}
