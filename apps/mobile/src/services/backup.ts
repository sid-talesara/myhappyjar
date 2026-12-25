import { File, Paths } from 'expo-file-system';
import {
  errorCodes,
  isErrorWithCode,
  keepLocalCopy,
  pick,
  saveDocuments,
  types,
} from '@react-native-documents/picker';
import {
  BackupError,
  buildBackup,
  notesToRestore,
  parseBackup,
  restoreBackup,
  toDateKey,
  type DatabaseClient,
} from '@myhappyjar/core';
import { deleteMedia, deleteTemporary, newMediaFile, storedMediaFile } from './media';
import { ZipReader, ZipWriter } from './zip';

const NOTES_ENTRY = 'my-happy-jar.json';
const MEDIA_FOLDER = 'media/';
const FILE_PREFIX = 'my-happy-jar-';

const mediaOf = (item: { photo_file: string | null; audio_file: string | null }) => [item.photo_file, item.audio_file];

const wasCancelled = (error: unknown) =>
  isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED;

/** Removes working copies of backups from the cache. */
export function deleteWorkingCopies(): void {
  for (const entry of Paths.cache.list()) {
    if (entry instanceof File && entry.name.startsWith(FILE_PREFIX)) entry.delete();
  }
}

/** Packs notes, photos and recordings into one zip at `file`. */
export async function writeBackup(db: DatabaseClient, file: File, now: Date): Promise<void> {
  const backup = buildBackup(db, now);
  file.create();
  const out = file.open();
  try {
    const zip = new ZipWriter(out);
    zip.addBytes(NOTES_ENTRY, new TextEncoder().encode(JSON.stringify(backup, null, 2)));
    const notes = backup.jars.flatMap((jar) => jar.notes);
    // A note and what it said before can share a photo.
    const names = new Set(notes.flatMap((note) => [note, ...note.earlier]).flatMap(mediaOf));
    for (const name of names) {
      if (!name) continue;
      const media = storedMediaFile(name);
      if (!media.exists) continue;
      const source = media.open();
      try {
        await zip.addFile(MEDIA_FOLDER + name, source);
      } finally {
        source.close();
      }
    }
    zip.finish();
  } finally {
    out.close();
  }
}

/** Builds a backup and lets the user choose where to keep it. False if they changed their mind. */
export async function saveBackup(db: DatabaseClient): Promise<boolean> {
  deleteWorkingCopies();
  const now = new Date();
  const file = new File(Paths.cache, `${FILE_PREFIX}${toDateKey(now)}.zip`);
  try {
    await writeBackup(db, file, now);
    const [result] = await saveDocuments({
      sourceUris: [file.uri],
      fileName: file.name,
      mimeType: 'application/zip',
      copy: true,
    });
    if (result.error) throw new Error(result.error);
    return true;
  } catch (error) {
    if (wasCancelled(error)) return false;
    throw error;
  } finally {
    if (file.exists) file.delete();
  }
}

export interface RestoreResult {
  added: number;
  /** Notes in the backup for days that already had one here. */
  alreadyHere: number;
}

/** Adds the contents of a backup zip. If anything fails, this phone is left as it was. */
export async function readBackup(db: DatabaseClient, file: File): Promise<RestoreResult> {
  const source = file.open();
  const copied: string[] = [];
  try {
    let zip: ZipReader;
    try {
      zip = new ZipReader(source);
    } catch {
      throw new BackupError('not-a-backup');
    }
    const notesEntry = zip.entries.get(NOTES_ENTRY);
    if (!notesEntry) throw new BackupError('not-a-backup');
    const backup = parseBackup(await zip.text(notesEntry));

    // Files get new names, so nothing already on this phone can be replaced.
    const broughtIn = new Map<string, string>();
    const bringIn = async (name: string | null): Promise<string | null> => {
      const entry = name ? zip.entries.get(MEDIA_FOLDER + name) : undefined;
      if (!name || !entry) return null;
      const already = broughtIn.get(name);
      if (already) return already;
      const target = newMediaFile(name.slice(name.lastIndexOf('.')));
      copied.push(target.name);
      target.create();
      const out = target.open();
      try {
        await zip.extract(entry, (bytes) => out.writeBytes(bytes));
      } finally {
        out.close();
      }
      broughtIn.set(name, target.name);
      return target.name;
    };
    for (const note of notesToRestore(db, backup)) {
      for (const item of [note, ...note.earlier]) {
        item.photo_file = await bringIn(item.photo_file);
        item.audio_file = await bringIn(item.audio_file);
      }
    }

    const total = backup.jars.reduce((sum, jar) => sum + jar.notes.length, 0);
    const { added } = restoreBackup(db, backup);
    return { added, alreadyHere: total - added };
  } catch (error) {
    copied.forEach(deleteMedia);
    throw error;
  } finally {
    source.close();
  }
}

/** Lets the user choose a backup and restores it. Null if they changed their mind. */
export async function restoreFromFile(db: DatabaseClient): Promise<RestoreResult | null> {
  let localUri: string | null = null;
  try {
    // Some storage apps label zips as unknown files, so allow any and check the contents.
    const [picked] = await pick({ type: [types.allFiles] });
    const [copy] = await keepLocalCopy({
      files: [{ uri: picked.uri, fileName: `${FILE_PREFIX}restore.zip` }],
      destination: 'cachesDirectory',
    });
    if (copy.status === 'error') throw new Error(copy.copyError);
    localUri = copy.localUri;
    return await readBackup(db, new File(localUri));
  } catch (error) {
    if (wasCancelled(error)) return null;
    throw error;
  } finally {
    deleteTemporary(localUri);
  }
}
