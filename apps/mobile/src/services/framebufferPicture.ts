import { Platform } from 'react-native';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';

interface PictureOptions {
  width: number;
  height: number;
  format: 'jpeg' | 'png';
  /** From 0 to 1, for JPEG only. */
  compress?: number;
}

/** Saves what has been drawn into a framebuffer as a temporary picture file, and resolves to its address. */
export async function framebufferPicture(
  context: WebGL2RenderingContext,
  framebuffer: WebGLFramebuffer,
  { width, height, format, compress }: PictureOptions,
): Promise<string> {
  if (Platform.OS === 'web') return readOnWeb(context, framebuffer, { width, height, format, compress });
  const gl = context as ExpoWebGLRenderingContext;
  // Phones hold drawing commands back until a frame ends, and a snapshot does not wait for them. Without
  // this, the framebuffer does not exist yet and the snapshot is taken of the screen instead.
  gl.flushEXP();
  const rect = { x: 0, y: 0, width, height };
  // An option that is there but undefined closes the whole app on Android, so it has to be left out.
  const options = compress === undefined ? { framebuffer, rect, format } : { framebuffer, rect, format, compress };
  const { localUri } = await GLView.takeSnapshotAsync(gl, options);
  return localUri.startsWith('file://') ? localUri : `file://${localUri}`;
}

/** Browsers have no files to save to, so the picture is carried in its own address. */
function readOnWeb(
  gl: WebGL2RenderingContext,
  framebuffer: WebGLFramebuffer,
  { width, height, format, compress }: PictureOptions,
): string {
  const pixels = new Uint8Array(width * height * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const page = canvas.getContext('2d')!;
  const image = page.createImageData(width, height);
  const row = width * 4;
  // GL counts rows from the bottom.
  for (let y = 0; y < height; y++) image.data.set(pixels.subarray((height - 1 - y) * row, (height - y) * row), y * row);
  page.putImageData(image, 0, 0);
  return canvas.toDataURL(`image/${format}`, compress);
}
