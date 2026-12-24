/** Draws the jar once, into a picture file, without needing it on screen. */
import { Platform } from 'react-native';
import { GLView } from 'expo-gl';
import type { KeepsakeKind } from '@myhappyjar/core';
import { JarScene, type NoteLook } from './JarScene';
import type { GL } from './gl';

export interface PortraitRequest {
  looks: NoteLook[];
  year: number;
  /** A picture of the owner's name, or null to leave it off the tag. */
  name: TexImageSource | null;
  keepsakes: KeepsakeKind[];
  /** In points. */
  width: number;
  height: number;
  /** Pixels to a point. */
  scale: number;
}

/** Resolves to the address of a temporary PNG. Rejects where this phone cannot run the scene. */
export async function drawPortrait(request: PortraitRequest): Promise<string> {
  const gl = (await GLView.createContextAsync()) as unknown as GL;
  try {
    const { width, height, scale } = request;
    const [w, h] = [Math.round(width * scale), Math.round(height * scale)];

    const buffer = (samples: number) => {
      const framebuffer = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      for (const [format, attachment] of [
        [gl.RGBA8, gl.COLOR_ATTACHMENT0],
        [gl.DEPTH_COMPONENT16, gl.DEPTH_ATTACHMENT],
      ]) {
        gl.bindRenderbuffer(gl.RENDERBUFFER, gl.createRenderbuffer());
        if (samples > 0) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
        else gl.renderbufferStorage(gl.RENDERBUFFER, format, w, h);
        gl.framebufferRenderbuffer(
          gl.FRAMEBUFFER,
          attachment,
          gl.RENDERBUFFER,
          gl.getParameter(gl.RENDERBUFFER_BINDING),
        );
      }
      return framebuffer;
    };
    const finished = buffer(0);
    const drawing = buffer(Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number));

    const scene = new JarScene(gl);
    scene.setYear(request.year);
    scene.setName(request.name);
    scene.setNotes(request.looks);
    scene.setKeepsakes(request.keepsakes);
    gl.bindFramebuffer(gl.FRAMEBUFFER, drawing);
    const jar = Math.min(height * 0.88, width);
    const layout = { centerX: width / 2, bottom: height * 0.925, height: jar };
    scene.render({ width, height, layout, spin: 0, tilt: 0 }, w, h);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, drawing);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, finished);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);

    if (Platform.OS === 'web') return readPixels(gl, finished, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, finished);
    const { uri } = await GLView.takeSnapshotAsync(gl as never, {
      framebuffer: finished,
      rect: { x: 0, y: 0, width: w, height: h },
      format: 'png',
    });
    return uri as string;
  } finally {
    await GLView.destroyContextAsync(gl as never);
  }
}

/** Browsers have no files to save to, so the picture is carried in its own address. */
function readPixels(gl: GL, finished: WebGLFramebuffer, w: number, h: number): string {
  const pixels = new Uint8Array(w * h * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, finished);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w, h];
  const page = canvas.getContext('2d')!;
  const image = page.createImageData(w, h);
  // GL counts rows from the bottom.
  for (let y = 0; y < h; y++) image.data.set(pixels.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  page.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}
