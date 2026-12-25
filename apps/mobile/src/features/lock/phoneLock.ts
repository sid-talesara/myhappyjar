import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

const { AuthenticationType, SecurityLevel } = LocalAuthentication;

export interface Sensor {
  /** As in "Open with …" */
  name: string;
  finger: boolean;
}

/** What this phone recognizes its owner by. */
export async function readSensor(): Promise<Sensor> {
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync().catch(
    (): LocalAuthentication.AuthenticationType[] => [],
  );
  const finger = types.includes(AuthenticationType.FINGERPRINT);
  const face = types.includes(AuthenticationType.FACIAL_RECOGNITION);
  if (Platform.OS === 'ios') return { name: finger ? 'Touch ID' : 'Face ID', finger };
  // Android lists what the phone can do, not which of them its owner set up.
  if (finger && face) return { name: 'your fingerprint or face', finger };
  return { name: face ? 'your face' : 'your fingerprint', finger: !face };
}

/** Whether a fingerprint or face is set up on this phone. */
export const canRecognize = () => LocalAuthentication.isEnrolledAsync().catch(() => false);

/**
 * - no           The user turned it away
 * - interrupted  Something else did, such as leaving the app or too many tries
 * - unprotected  The phone has no screen lock left, so it can't tell who is asking
 */
export type Answer = 'yes' | 'no' | 'interrupted' | 'unprotected';

let asked: Promise<Answer> | null = null;

/**
 * Asks for a fingerprint or face. The phone offers its own screen lock when neither works.
 *
 * The phone asks one question at a time, and the router mounts everything twice as the app starts.
 * So a question already on the screen is shared, or its answer would go to a lock that is gone.
 */
export function askPhone(promptMessage: string): Promise<Answer> {
  asked ??= ask(promptMessage).finally(() => {
    asked = null;
  });
  return asked;
}

async function ask(promptMessage: string): Promise<Answer> {
  const result = await LocalAuthentication.authenticateAsync({ promptMessage }).catch(() => null);
  if (result?.success) return 'yes';
  if (await isUnprotected()) return 'unprotected';
  return result?.error === 'user_cancel' ? 'no' : 'interrupted';
}

/** Asks for a fingerprint or face and nothing else, to be sure that it works before relying on it. */
export async function tryRecognizing(promptMessage: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage,
    cancelLabel: 'Not now',
    disableDeviceFallback: true,
  }).catch(() => null);
  return Boolean(result?.success);
}

/** Only a clear "none" counts. A phone that can't say is treated as protected. */
export const isUnprotected = async () =>
  (await LocalAuthentication.getEnrolledLevelAsync().catch(() => null)) === SecurityLevel.NONE;
