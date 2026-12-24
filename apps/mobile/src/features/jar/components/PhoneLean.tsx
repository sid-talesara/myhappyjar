import { useEffect } from 'react';
import { runOnJS, SensorType, useAnimatedReaction, useAnimatedSensor, useSharedValue } from 'react-native-reanimated';

/** Smaller changes than this are a hand that is holding still. */
const STEP = 0.03;
/** The full effect comes at about 35 degrees. */
const FULL = 9.81 * 0.57;

/** Follows how far the phone leans to its left (-1) or right (1). Mounted only while the jar is in view. */
export function PhoneLean({ onChange }: { onChange: (lean: number) => void }) {
  const { sensor } = useAnimatedSensor(SensorType.GRAVITY, { interval: 60 });
  const told = useSharedValue(0);
  useAnimatedReaction(
    () => Math.max(-1, Math.min(1, sensor.value.x / FULL)),
    (lean) => {
      if (Math.abs(lean - told.value) < STEP) return;
      told.value = lean;
      runOnJS(onChange)(lean);
    },
  );
  useEffect(() => () => onChange(0), [onChange]);
  return null;
}
