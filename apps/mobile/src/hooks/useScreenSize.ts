import { useMemo } from 'react';
import { useSafeAreaFrame } from 'react-native-safe-area-context';

/**
 * The size of the whole screen the app draws on. `useWindowDimensions` leaves the status and navigation
 * bars out on Android 14 and older, although the app draws under them there too.
 */
export function useScreenSize(): { width: number; height: number } {
  const { width, height } = useSafeAreaFrame();
  return useMemo(() => ({ width, height }), [width, height]);
}
