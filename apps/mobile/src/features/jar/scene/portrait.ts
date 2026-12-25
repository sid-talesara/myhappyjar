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

    const buffer = (across: number, down: number) => {
      const framebuffer = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      for (const [format, attachment] of [
        [gl.RGBA8, gl.COLOR_ATTACHMENT0],
        [gl.DEPTH_COMPONENT16, gl.DEPTH_ATTACHMENT],
      ]) {
        const storage = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, storage);
        gl.renderbufferStorage(gl.RENDERBUFFER, format, across, down);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, storage);
      }
      return framebuffer;
    };
    // Drawn at twice the size and then brought down, for smooth edges. expo-gl has no other way off screen.
    const finished = buffer(w, h);
    const largest = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number;
    const times = Math.max(w, h) * 2 <= largest ? 2 : 1;
    const drawing = buffer(w * times, h * times);

    const scene = new JarScene(gl);
    scene.setYear(request.year);
    scene.setName(request.name);
    scene.setNotes(request.looks);
    scene.setKeepsakes(request.keepsakes);
    gl.bindFramebuffer(gl.FRAMEBUFFER, drawing);
    const jar = Math.min(height * 0.88, width);
    const layout = { centerX: width / 2, bottom: height * 0.925, height: jar };
    scene.render({ width, height, layout, spin: 0, tilt: 0 }, w * times, h * times);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, drawing);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, finished);
    gl.blitFramebuffer(0, 0, w * times, h * times, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR);

    return await framebufferPicture(gl, finished, { width: w, height: h, format: 'png' });
  } finally {
    await GLView.destroyContextAsync(gl as never);
  }
}
