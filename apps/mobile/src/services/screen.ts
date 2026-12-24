import { createRef, type RefObject } from 'react';
import type { View } from 'react-native';

export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The view that fills the whole screen, set by the root layout. */
export const screenRoot = createRef<View>();

/**
 * Where a view is, from the top left of the screen the app draws on. Android counts a view's place in
 * the window from below the status bar, although the app draws under it, so the difference is taken out.
 */
export function measureOnScreen(view: RefObject<View | null>, answer: (rect: ScreenRect) => void): void {
  view.current?.measureInWindow((x, y, width, height) => {
    if (!screenRoot.current) {
      answer({ x: x || 0, y: y || 0, width, height });
      return;
    }
    screenRoot.current.measureInWindow((left, top) =>
      answer({ x: (x || 0) - (left || 0), y: (y || 0) - (top || 0), width, height }),
    );
  });
}
