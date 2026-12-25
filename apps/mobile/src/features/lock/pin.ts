import * as SecureStore from 'expo-secure-store';

/** The PIN and failed-attempt count live in the iOS Keychain / Android Keystore. */
const PIN_KEY = 'app_lock_pin';
const FAILURES_KEY = 'app_lock_failures';
const OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const PIN_LENGTH = 4;
const FREE_ATTEMPTS = 5;
const COOLDOWN_MS = 30_000;

interface Failures {
  count: number;
  lastAt: number;
}

async function readFailures(): Promise<Failures> {
  const raw = await SecureStore.getItemAsync(FAILURES_KEY, OPTIONS);
  return raw ? (JSON.parse(raw) as Failures) : { count: 0, lastAt: 0 };
}

export async function savePin(pin: string): Promise<void> {
  await SecureStore.setItemAsync(PIN_KEY, pin, OPTIONS);
  await SecureStore.deleteItemAsync(FAILURES_KEY, OPTIONS);
}

export async function clearPin(): Promise<void> {
  await SecureStore.deleteItemAsync(PIN_KEY, OPTIONS);
  await SecureStore.deleteItemAsync(FAILURES_KEY, OPTIONS);
}

export type PinResult = { ok: true } | { ok: false; waitSeconds: number };

/** After five wrong tries, each further try needs a 30 second wait, even after a restart. */
export async function checkPin(pin: string, now = Date.now()): Promise<PinResult> {
  const failures = await readFailures();
  const elapsed = now - failures.lastAt;
  // A clock set backwards must not shorten the wait.
  if (failures.count >= FREE_ATTEMPTS && elapsed < COOLDOWN_MS) {
    return { ok: false, waitSeconds: Math.ceil((COOLDOWN_MS - Math.max(0, elapsed)) / 1000) };
  }
  if (pin === (await SecureStore.getItemAsync(PIN_KEY, OPTIONS))) {
    await SecureStore.deleteItemAsync(FAILURES_KEY, OPTIONS);
    return { ok: true };
  }
  const count = failures.count + 1;
  await SecureStore.setItemAsync(FAILURES_KEY, JSON.stringify({ count, lastAt: now }), OPTIONS);
  return { ok: false, waitSeconds: count >= FREE_ATTEMPTS ? COOLDOWN_MS / 1000 : 0 };
}
