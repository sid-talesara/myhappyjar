/** The app's jar on a canvas, and the made-up year that fills it. */
import { JarScene, parseColor, type NoteLook, type SceneView } from '@scene/JarScene';
import { NOTE_COLORS, type KeepsakeKind, type NoteColorEnum } from './core';
import { colors } from './ui';

/** The year on the tag: the first whole year that someone joining now can fill. */
export const YEAR = 2027;

export const chance = (i: number, salt: number) => {
  const x = Math.sin(i * 91.7 + salt * 47.3) * 9871.13;
  return x - Math.floor(x);
};

/** Joyful and cozy come up most. The first note is the visitor's own. */
export const sampleYear = (own: NoteColorEnum): NoteColorEnum[] =>
  Array.from({ length: 324 }, (_, i) => {
    const r = chance(i + 1, 11);
    return i === 0 ? own : NOTE_COLORS[[0.25, 0.42, 0.55, 0.71, 0.86, 1].findIndex((edge) => r < edge)];
  });

export const lookOf = (mood: NoteColorEnum): NoteLook => ({
  color: parseColor(colors.noteColors[mood]),
  shape: NOTE_COLORS.indexOf(mood),
});

export const keepsakesFor = (count: number): KeepsakeKind[] => [
  ...(count >= 1 ? (['first'] as const) : []),
  ...(count >= 50 ? (['fifty'] as const) : []),
  ...(count >= 100 ? (['hundred'] as const) : []),
];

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
