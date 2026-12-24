import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { buildExport, toDateKey, type DatabaseClient } from '@myhappyjar/core';

const FILE_PREFIX = 'my-happy-jar-';

/** Removes earlier exports still sitting in the cache. */
export function deleteExports(): void {
  for (const entry of Paths.cache.list()) {
    if (entry instanceof File && entry.name.startsWith(FILE_PREFIX)) entry.delete();
  }
}

/** Writes a JSON backup to the cache and opens the system share sheet with it. */
export async function shareExport(db: DatabaseClient): Promise<void> {
  const file = new File(Paths.cache, `${FILE_PREFIX}${toDateKey(new Date())}.json`);
  deleteExports();
  file.create();
  file.write(JSON.stringify(buildExport(db), null, 2));
  try {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
  } finally {
    // Android share targets may still be reading the file; the next export replaces it.
    if (process.env.EXPO_OS === 'ios' && file.exists) file.delete();
  }
}
