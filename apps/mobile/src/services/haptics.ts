/**
 * Haptics service — wraps expo-haptics and respects preferences.haptics_enabled.
 */
import * as ExpoHaptics from 'expo-haptics';

export async function hapticsImpact(style: ExpoHaptics.ImpactFeedbackStyle, enabled: boolean): Promise<void> {
  if (!enabled) return;
  try {
    await ExpoHaptics.impactAsync(style);
  } catch {
    // Haptics not available on this device — silent fail
  }
}

export async function hapticsNotification(type: ExpoHaptics.NotificationFeedbackType, enabled: boolean): Promise<void> {
  if (!enabled) return;
  try {
    await ExpoHaptics.notificationAsync(type);
  } catch {
    // Haptics not available on this device — silent fail
  }
}

let on = false;

/** Follows the switch in Settings. */
export function setHapticsOn(next: boolean): void {
  on = next;
}

/** A small touch for something the user is holding, such as a lid. */
export function touch(style: ExpoHaptics.ImpactFeedbackStyle = ExpoHaptics.ImpactFeedbackStyle.Soft): void {
  void hapticsImpact(style, on);
}

export { ExpoHaptics };
