import type { RefObject } from 'react';
import { PixelRatio, Platform, type View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { deleteWorkingCopies } from './backup';
import { deleteTemporary } from './media';

/** Wide enough to stay sharp on any phone it is sent to. */
const PIXELS = 1080;

/**
 * Makes a picture of a card and hands it to the phone's own share sheet. Nothing is sent
 * until the user picks where it goes. `name` becomes the file's name.
 */
export async function shareCard(
  card: RefObject<View | null>,
  size: { width: number; height: number },
  name: string,
): Promise<void> {
  // iOS measures the picture in points and Android in pixels.
  const width = Platform.OS === 'ios' ? PIXELS / PixelRatio.get() : PIXELS;
  const taken = await captureRef(card, {
    format: 'png',
    result: 'tmpfile',
    width: Math.round(width),
    height: Math.round((width * size.height) / size.width),
  });
  const uri = taken.startsWith('file://') ? taken : `file://${taken}`;
  // The last picture shared is only cleared now, because the app that received it may have been slow to read it.
  deleteWorkingCopies();
  const file = new File(Paths.cache, `my-happy-jar-${name}.png`);
  try {
    new File(uri).copy(file);
  } finally {
    deleteTemporary(uri);
  }
  await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share this picture' });
}
