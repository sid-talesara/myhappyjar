import { Directory, File, Paths } from 'expo-file-system';

/**
 * Photos and recordings live in the app's private documents folder. Notes store only
 * the file name, because iOS can change the folder's absolute path on app updates.
 */
const mediaDirectory = () => new Directory(Paths.document, 'media');

const isStoredName = (value: string) => !value.includes('/') && !value.includes(':');

/** Resolves a note's media value (stored name or freshly picked URI) for display. */
export function mediaUri(value: string): string {
  return isStoredName(value) ? new File(mediaDirectory(), value).uri : value;
}

/** Copies a freshly picked file into permanent storage and returns its stored name. */
export function persistMedia(value: string | null | undefined): string | null {
  if (!value) return null;
  if (isStoredName(value)) return value;

  const directory = mediaDirectory();
  if (!directory.exists) directory.create({ intermediates: true });
  const source = new File(value);
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${source.extension}`;
  source.copy(new File(directory, name));
  return name;
}

/** Removes the working copy that the camera, recorder or page capture left in the cache. */
export function deleteTemporary(uri: string | null | undefined): void {
  if (!uri || isStoredName(uri)) return;
  try {
    const file = new File(uri);
    if (/\/(cache|Caches|tmp)\//.test(uri) && file.exists) file.delete();
  } catch {
    // The system clears the cache on its own in time.
  }
}

export function deleteMedia(value: string | null | undefined): void {
  if (!value || !isStoredName(value)) return;
  try {
    const file = new File(mediaDirectory(), value);
    if (file.exists) file.delete();
  } catch {
    // A missing or locked file must never block the note change itself.
  }
}

export function deleteAllMedia(): void {
  const directory = mediaDirectory();
  if (directory.exists) directory.delete();
}
