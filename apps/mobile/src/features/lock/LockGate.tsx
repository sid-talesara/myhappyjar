import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';
import * as LocalAuthentication from 'expo-local-authentication';
import { PreferencesRepository } from '@myhappyjar/core';
import { Button, Sketch, Text, colors } from '@myhappyjar/ui';
import { showSlip } from '../../components/Slip';
import { notifyDataChanged, useDataVersion } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { arrived } from '../../services/arrival';
import { eraseEverything } from '../../services/erase';
import { checkPin, clearPin, PIN_LENGTH } from './pin';
import { PinPad } from './PinPad';

/** Long enough to pick a photo or answer a permission prompt without re-locking. */
const GRACE_MS = 30_000;

/** iOS presents modal screens in front of the app's root view, so a plain overlay would sit behind them. */
const Overlay = Platform.OS === 'ios' ? FullWindowOverlay : React.Fragment;

/** Covers the whole app until the user unlocks it, and hides it in the app switcher. */
export function LockGate({ children }: { children: React.ReactNode }) {
  const db = useDb();
  useDataVersion();
  const preferences = new PreferencesRepository(db).get();
  const enabled = Boolean(preferences?.app_lock_enabled);

  const [locked, setLocked] = useState(enabled);
  const [covered, setCovered] = useState(false);
  const leftAt = useRef<number | null>(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setCovered(state !== 'active');
      if (state === 'background') leftAt.current = Date.now();
      if (state === 'active') {
        const away = leftAt.current === null ? 0 : Date.now() - leftAt.current;
        leftAt.current = null;
        if (enabledRef.current && (away > GRACE_MS || away < 0)) setLocked(true);
        // The day, or the year, may have changed while the app was away.
        notifyDataChanged();
      }
    });
    return () => subscription.remove();
  }, []);

  const showLock = enabled && locked;
  useEffect(() => {
    if (showLock) arrived();
  }, [showLock]);
  return (
    <View style={styles.flex}>
      <View
        style={styles.flex}
        accessibilityElementsHidden={showLock}
        importantForAccessibility={showLock ? 'no-hide-descendants' : 'auto'}
      >
        {children}
      </View>
      {enabled && (locked || covered) && (
        <Overlay>
          {locked && (
            <LockScreen biometric={Boolean(preferences?.biometric_enabled)} onUnlock={() => setLocked(false)} />
          )}
          {covered && <View style={styles.cover} />}
        </Overlay>
      )}
    </View>
  );
}

function LockScreen({ biometric, onUnlock }: { biometric: boolean; onUnlock: () => void }) {
  const db = useDb();
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(false);

  const tryBiometric = useCallback(async () => {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Open your jar',
      cancelLabel: 'Use PIN',
      disableDeviceFallback: true,
    }).catch(() => null);
    if (result?.success) onUnlock();
  }, [onUnlock]);

  useEffect(() => {
    if (biometric) void tryBiometric();
  }, [biometric, tryBiometric]);

  const enter = async (value: string) => {
    setPin(value);
    if (value.length < PIN_LENGTH) return;
    setChecking(true);
    try {
      const result = await checkPin(value);
      if (result.ok) {
        onUnlock();
        return;
      }
      setMessage(
        result.waitSeconds > 0
          ? `Too many tries. Wait ${result.waitSeconds} seconds, then try again.`
          : 'That PIN doesn’t match.',
      );
    } catch {
      setMessage('Your PIN could not be checked. Try again.');
    } finally {
      setPin('');
      setChecking(false);
    }
  };

  const forgot = async () => {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level === LocalAuthentication.SecurityLevel.NONE) {
      showSlip(
        'Your PIN can’t be recovered',
        'This phone has no screen lock to confirm it’s you. The only way back in is to erase the jar and start again.',
        [
          { label: 'Keep trying', quiet: true },
          { label: 'Erase everything', harm: true, onPress: () => void eraseEverything(db) },
        ],
      );
      return;
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Confirm it’s you to turn off app lock',
    });
    if (!result.success) return;
    await clearPin();
    new PreferencesRepository(db).update({ app_lock_enabled: 0, biometric_enabled: 0 });
    notifyDataChanged();
    onUnlock();
  };

  return (
    <SafeAreaView style={styles.lock} accessibilityViewIsModal>
      <View style={styles.lockText}>
        <Sketch name="jar" size={56} wash={colors.accentSoft} />
        <Text variant="voice" style={styles.center}>
          Your jar is closed.
        </Text>
        <Text
          variant="body"
          color={message ? colors.ink : colors.inkMuted}
          style={styles.center}
          accessibilityLiveRegion="polite"
        >
          {message || 'Enter your PIN to open it.'}
        </Text>
      </View>
      <PinPad value={pin} onChange={enter} disabled={checking} />
      <View>
        {biometric && <Button variant="ghost" label="Use face or fingerprint" onPress={tryBiometric} />}
        <Button variant="ghost" label="Forgot PIN" onPress={forgot} textStyle={{ color: colors.inkMuted }} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  cover: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg },
  lock: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.bg,
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  lockText: { gap: 6, alignItems: 'center' },
  center: { textAlign: 'center' },
});
