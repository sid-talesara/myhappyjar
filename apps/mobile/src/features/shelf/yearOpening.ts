/**
 * Opening a finished year. The seal breaks, the lid comes away, and the jar tips until it is
 * empty. Like the introduction's performance, it only answers with what the scene should show.
 */
import type { SceneView } from '../jar/scene/JarScene';
import { clamp01, easeInOut, lerp, span } from '../jar/scene/math';
import { lerpLayout, type JarLayout } from '../jar/scene/ritual';

/** Seconds since the seal broke. */
export const YEAR_BEATS = { lid: 0.45, tip: 1.1, pour: 1.7, empty: 4.2, away: 4.5, sort: 5, sorted: 6.6 } as const;

/** The most shapes that are drawn. In a full year, each stands for several notes. */
const MOST = 42;

export interface Mood<Color extends string> {
  color: Color;
  count: number;
  /** How many shapes stand for them. */
  shapes: number;
}

/** How a year felt, in the order the moods are given. A mood that was there at all is always seen. */
export function tally<Color extends string>(notes: { color: Color }[], order: readonly Color[]): Mood<Color>[] {
  const each = Math.max(1, notes.length / MOST);
  return order.map((color) => {
    const count = notes.filter((note) => note.color === color).length;
    return { color, count, shapes: count === 0 ? 0 : Math.max(1, Math.round(count / each)) };
  });
}

export const sealedLayout = ({ width, height }: { width: number; height: number }): JarLayout => ({
  centerX: width / 2,
  bottom: height * 0.84,
  height: Math.min(height * 0.5, width * 0.94),
});

export const pouringLayout = ({ width, height }: { width: number; height: number }): JarLayout => ({
  centerX: width / 2,
  bottom: height * 0.44,
  height: Math.min(height * 0.31, width * 0.64),
});

/** The scene, `broken` seconds after the seal, or before it while that is null. */
export function yearView(stage: { width: number; height: number }, clock: number, broken: number | null): SceneView {
  const t = broken ?? 0;
  const over = easeInOut(span(t, YEAR_BEATS.lid, YEAR_BEATS.pour));
  const layout = lerpLayout(sealedLayout(stage), pouringLayout(stage), over);
  // Empty, it is carried up and out of the way.
  layout.bottom = lerp(layout.bottom, -layout.height * 0.4, easeInOut(span(t, YEAR_BEATS.away, YEAR_BEATS.sort + 0.4)));
  const tip = easeInOut(span(t, YEAR_BEATS.tip, YEAR_BEATS.pour));
  const shaking = t > YEAR_BEATS.pour && t < YEAR_BEATS.empty ? Math.sin(t * 17) * 0.02 : 0;
  return {
    ...stage,
    layout,
    spin: 0,
    tilt: 0,
    dusk: 1,
    redraw: Math.floor(clock * 4.5) % 3,
    gleam: Math.sin(clock * 0.6) * 0.5,
    lid: broken === null ? 0 : clamp01((t - YEAR_BEATS.lid) / 0.9) * 2,
    tip: broken === null ? undefined : tip + shaking,
    lamp: { x: stage.width / 2, y: stage.height * lerp(0.6, 0.55, over), reach: stage.width * 1.05 },
  };
}

/** How many of the jar's notes have left it. */
export const poured = (total: number, broken: number): number =>
  Math.round(total * clamp01((broken - YEAR_BEATS.pour) / (YEAR_BEATS.empty - YEAR_BEATS.pour)));
