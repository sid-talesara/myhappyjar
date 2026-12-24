import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export interface Picture {
  uri: string;
  width: number;
  height: number;
}

/** Sharp at the size a note shows it, and light enough to keep one for every day of a year. */
const LONGEST = 1440;

/** The middle of a picture, cut so that its width over height lies between `narrowest` and `widest`. */
export function printCrop(width: number, height: number, narrowest: number, widest: number) {
  const ratio = Math.min(widest, Math.max(narrowest, width / height));
  const cut = {
    width: Math.round(Math.min(width, height * ratio)),
    height: Math.round(Math.min(height, width / ratio)),
  };
  return {
    originX: Math.floor((width - cut.width) / 2),
    originY: Math.floor((height - cut.height) / 2),
    ...cut,
  };
}

/**
 * Cuts a photo to fit the print and turns it upright. The camera's own photos are square, as
 * seen in its window. Others keep their shape unless they are very tall or wide.
 */
export async function trimPhoto(uri: string, from: 'camera' | 'library'): Promise<Picture> {
  const whole = await ImageManipulator.manipulate(uri).renderAsync();
  const [narrowest, widest] = from === 'camera' ? [1, 1] : [0.8, 1.25];
  const crop = printCrop(whole.width, whole.height, narrowest, widest);
  const context = ImageManipulator.manipulate(whole).crop(crop);
  if (Math.max(crop.width, crop.height) > LONGEST) {
    context.resize(crop.width >= crop.height ? { width: LONGEST } : { height: LONGEST });
  }
  const cut = await context.renderAsync();
  const { width, height, uri: file } = await cut.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 });
  // Full-size photos are large, so they are not left for the garbage collector to notice.
  whole.release();
  cut.release();
  return { uri: file, width, height };
}
