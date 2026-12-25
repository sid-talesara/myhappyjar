import { requireOptionalNativeModule } from 'expo';
import * as ImagePicker from 'expo-image-picker';
import { deleteTemporary } from './media';

/** Sharp at any size the app shows, and light enough to keep one for every day of a year. */
const SHORTEST = 1440;
/** For very wide or tall photos, whose long side would otherwise have no limit. */
const LONGEST = 4096;

/** Android only: iPhones open large photos without running out of memory. */
const shrinker = requireOptionalNativeModule<{
  shrink(uri: string, shortest: number, longest: number): Promise<string>;
}>('PhotoShrinker');

/** Lets the user choose one photo, and resolves to a temporary copy of it. Null when they chose none. */
export async function pickPhoto(quality: number): Promise<string | null> {
  // Below full quality the picker opens the whole photo to write it again, so on Android it only copies it.
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: shrinker ? 1 : quality });
  if (result.canceled) return null;
  const { uri } = result.assets[0];
  if (!shrinker) return uri;
  try {
    return await shrinker.shrink(uri, SHORTEST, LONGEST);
  } finally {
    deleteTemporary(uri);
  }
}
