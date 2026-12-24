import type { JarLayout } from './scene/ritual';

/** Fits the jar inside a canvas, leaving room around it for its shadow and reflections. */
export function fitJar(width: number, height: number): JarLayout {
  // Seen from slightly above, the near edge of the base sits a little below the table line.
  const nearEdge = 0.075;
  const jar = Math.min((height - 40) / (1 + nearEdge), width * 0.98);
  const spare = height - jar * (1 + nearEdge);
  return { centerX: width / 2, bottom: height - jar * nearEdge - spare * 0.6, height: jar };
}

interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Home's title above the jar, and its count, button and tabs below, while the jar is young. */
export const HEADER_HEIGHT = 128;
const BELOW_JAR = 214;

let homeRect: WindowRect | null = null;

/** Home reports where its jar is, so a saved note's ritual can end exactly on top of it. */
export function reportHomeJar(rect: WindowRect) {
  homeRect = rect;
}

/** Home's jar in window coordinates, or a sensible place for it before Home has been laid out. */
export function homeJarLayout(
  windowWidth: number,
  windowHeight: number,
  insets: { top: number; bottom: number } = { top: 0, bottom: 0 },
): JarLayout {
  const rect = homeRect ?? {
    x: 0,
    y: insets.top + HEADER_HEIGHT,
    width: windowWidth,
    height: windowHeight - insets.top - insets.bottom - HEADER_HEIGHT - BELOW_JAR,
  };
  const fit = fitJar(rect.width, rect.height);
  return { centerX: rect.x + fit.centerX, bottom: rect.y + fit.bottom, height: fit.height };
}
