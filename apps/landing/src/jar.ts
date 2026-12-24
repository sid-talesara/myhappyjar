/** The app's jar on a canvas, standing exactly where its still picture stands on the page. */
import { JarScene, parseColor, type NoteLook, type SceneView } from '@scene/JarScene';
import { colors } from './ui';
import { NOTE_COLORS, type KeepsakeKind, type NoteColorEnum } from './core';

/** In the still pictures the jar takes up this much of a square, and stands this far down it. */
export const STILL = { height: 0.84, bottom: 0.92 };
/** The year on every tag. The still pictures carry it too, so change them together. */
export const YEAR = 2027;

const chance = (i: number, salt: number) => {
  const x = Math.sin(i * 91.7 + salt * 47.3) * 9871.13;
  return x - Math.floor(x);
};

/** A made-up year of moods. Joyful and cozy come up most. */
export const SAMPLE_YEAR: NoteColorEnum[] = Array.from({ length: 324 }, (_, i) => {
  const r = chance(i + 1, 11);
  return NOTE_COLORS[[0.25, 0.42, 0.55, 0.71, 0.86, 1].findIndex((edge) => r < edge)];
});

export const lookOf = (mood: NoteColorEnum): NoteLook => ({
  color: parseColor(colors.noteColors[mood]),
  shape: NOTE_COLORS.indexOf(mood),
});

export const keepsakesFor = (count: number, finished = false): KeepsakeKind[] => [
  ...(count >= 1 ? (['first'] as const) : []),
  ...(count >= 50 ? (['fifty'] as const) : []),
  ...(count >= 100 ? (['hundred'] as const) : []),
  ...(finished ? (['year'] as const) : []),
];

const MAX_DENSITY = 2;
const RADIANS_PER_POINT = 0.0085;

export class PageJar {
  readonly scene: JarScene;
  /** What to draw. Change it, then call `paint`. */
  view: Partial<SceneView> = {};
  spin = 0;
  private velocity = 0;
  private spinning = 0;

  private constructor(
    private canvas: HTMLCanvasElement,
    private still: HTMLElement,
    gl: WebGL2RenderingContext,
  ) {
    this.scene = new JarScene(gl);
    this.scene.setYear(YEAR);
    new ResizeObserver(() => this.paint()).observe(canvas);
  }

  /** Null when the browser can't draw it. The still picture then stays. */
  static create(canvas: HTMLCanvasElement, still: HTMLElement): PageJar | null {
    try {
      const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
      if (!gl) return null;
      const jar = new PageJar(canvas, still, gl);
      canvas.addEventListener('webglcontextlost', () => {
        canvas.hidden = true;
        still.classList.remove('live');
      });
      jar.paint();
      still.classList.add('live');
      return jar;
    } catch (error) {
      console.warn('The jar is shown as a picture.', error);
      canvas.hidden = true;
      return null;
    }
  }

  paint = () => {
    const { canvas, still } = this;
    const { width, height, left, top } = canvas.getBoundingClientRect();
    if (width === 0 || height === 0) return;
    const density = Math.min(MAX_DENSITY, window.devicePixelRatio || 1);
    const [w, h] = [Math.round(width * density), Math.round(height * density)];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    const place = still.getBoundingClientRect();
    const layout = {
      centerX: place.left - left + place.width / 2,
      bottom: place.top - top + place.height * STILL.bottom,
      height: place.height * STILL.height,
    };
    this.scene.render({ width, height, layout, tilt: 0, ...this.view, spin: this.spin + (this.view.spin ?? 0) }, w, h, true);
  };

  /** Lets the jar be turned by dragging sideways. Scrolling past it still works. */
  turnedBy(handle: HTMLElement, coasts: boolean) {
    let last: { x: number; at: number } | null = null;
    handle.addEventListener('pointerdown', (event) => {
      last = { x: event.clientX, at: event.timeStamp };
      this.velocity = 0;
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove', (event) => {
      if (!last) return;
      const moved = (event.clientX - last.x) * RADIANS_PER_POINT;
      this.velocity = moved / Math.max(0.008, (event.timeStamp - last.at) / 1000);
      last = { x: event.clientX, at: event.timeStamp };
      this.spin += moved;
      this.paint();
    });
    const release = () => {
      if (!last) return;
      last = null;
      if (coasts) this.coast();
    };
    handle.addEventListener('pointerup', release);
    handle.addEventListener('pointercancel', release);
  }

  private coast() {
    cancelAnimationFrame(this.spinning);
    let before = performance.now();
    const step = (now: number) => {
      const elapsed = Math.min(0.05, (now - before) / 1000);
      before = now;
      this.spin += this.velocity * elapsed;
      this.velocity *= 0.06 ** elapsed;
      this.paint();
      if (Math.abs(this.velocity) > 0.03) this.spinning = requestAnimationFrame(step);
    };
    this.spinning = requestAnimationFrame(step);
  }
}
