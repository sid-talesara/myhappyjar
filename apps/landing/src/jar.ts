/** The app's jar on a canvas, for as long as the browser can draw it. */
import { JarScene, parseColor, type NoteLook, type SceneView } from '@scene/JarScene';
import { NOTE_COLORS, type NoteColorEnum } from './core';
import { colors } from './ui';

/** The year on the tag: the first whole year that someone joining now can fill. */
export const YEAR = 2027;

export const lookOf = (mood: NoteColorEnum): NoteLook => ({
  color: parseColor(colors.noteColors[mood]),
  shape: NOTE_COLORS.indexOf(mood),
});

const MAX_DENSITY = 2;

export interface Painter {
  scene: JarScene;
  paint(view: SceneView): void;
}

/** Null when the browser can't draw the jar. */
export function createPainter(canvas: HTMLCanvasElement): Painter | null {
  try {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl) return null;
    const scene = new JarScene(gl);
    return {
      scene,
      paint(view) {
        const density = Math.min(MAX_DENSITY, window.devicePixelRatio || 1);
        const [w, h] = [Math.round(view.width * density), Math.round(view.height * density)];
        if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
        scene.render(view, w, h, true);
      },
    };
  } catch (error) {
    console.warn('The jar can’t be drawn here.', error);
    return null;
  }
}
