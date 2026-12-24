/** Draws the jar once, into a picture file, without needing it on screen. */
import { GLView } from 'expo-gl';
import type { KeepsakeKind } from '@myhappyjar/core';
import { framebufferPicture } from '../../../services/framebufferPicture';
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

    return await framebufferPicture(gl, finished, { width: w, height: h, format: 'png' });
  } finally {
    await GLView.destroyContextAsync(gl as never);
  }
}
