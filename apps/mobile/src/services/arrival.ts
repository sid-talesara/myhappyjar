import type { JarLayout } from '../features/jar/scene/ritual';

/** What the splash screen gives way to: Home, where its jar grows into the real one, or any other screen. */
export type FirstScreen = { jar: JarLayout | null };

let first: FirstScreen | null = null;
let waiting: ((screen: FirstScreen) => void) | null = null;

/** The first screen has something to show. Only the first call since the app started counts. */
export function arrived(jar: JarLayout | null = null): void {
  if (first) return;
  first = { jar };
  waiting?.(first);
  waiting = null;
}

/** Calls back as soon as there is a first screen, which may be now. */
export function onArrival(callback: (screen: FirstScreen) => void): () => void {
  if (first) callback(first);
  else waiting = callback;
  return () => {
    if (waiting === callback) waiting = null;
  };
}

/** The splash picture, in points, as app.json shows it, and where the jar stands in it. */
export const SPLASH = { size: 220, jar: { width: 0.432, height: 0.565, middle: 0.497 } };
/** The real jar is slimmer than the one on the icon. */
const SLIMNESS = 0.635;

/** How the splash picture has to move, grow and slim down for its jar to cover another one. */
export function flightTo(jar: JarLayout, window: { width: number; height: number }) {
  const scaleY = jar.height / (SPLASH.size * SPLASH.jar.height);
  const scaleX = (jar.height * SLIMNESS) / (SPLASH.size * SPLASH.jar.width);
  const offMiddle = (SPLASH.jar.middle - 0.5) * SPLASH.size * scaleY;
  return {
    scaleX,
    scaleY,
    x: jar.centerX - window.width / 2,
    y: jar.bottom - jar.height / 2 - window.height / 2 - offMiddle,
  };
}
