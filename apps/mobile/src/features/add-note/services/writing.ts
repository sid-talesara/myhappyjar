import type { RefObject } from 'react';
import { Image, Platform, type View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/**
 * Photographs the written page so the folding paper carries the user's own words. Returns
 * null if the picture cannot be taken, and the paper is then drawn with plain lines.
 */
export async function photographPage(page: RefObject<View | null>): Promise<TexImageSource | null> {
  try {
    if (Platform.OS === 'web') {
      const uri = await captureRef(page, { format: 'png', result: 'data-uri' });
      const image = new window.Image();
      image.src = uri;
      await image.decode();
      return image;
    }
    const path = await captureRef(page, { format: 'jpg', quality: 0.95, result: 'tmpfile' });
    const localUri = path.startsWith('file://') ? path : `file://${path}`;
    const { width, height } = await Image.getSize(localUri);
    // expo-gl reads image files directly when given this shape in place of a DOM image.
    return { localUri, width, height } as unknown as TexImageSource;
  } catch {
    return null;
  }
}
