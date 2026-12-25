import { Easing } from 'react-native-reanimated';
import { motionCurves, motionDurations } from '@myhappyjar/ui';

/** How everything moves: quickly at first, then coming to rest like paper on a table. */
export const SOFT = Easing.bezier(...motionCurves.easeOut);
export const { swap: SWAP_MS, settle: SETTLE_MS, arrive: ARRIVE_MS } = motionDurations;
