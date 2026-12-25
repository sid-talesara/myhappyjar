import React, { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Keyboard, Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';
import { PreferencesRepository } from '@myhappyjar/core';
import { Button, Press, Sketch, Text, colors } from '@myhappyjar/ui';
import { showSlip } from '../../components/Slip';
import { notifyDataChanged, useDataVersion } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { arrived } from '../../services/arrival';
import { eraseEverything } from '../../services/erase';
import { hideFromRecents } from '../../services/recents';
import { SWAP_MS } from '../../theme/motion';
import { askPhone } from './phoneLock';
import { checkPin, clearPin, PIN_LENGTH } from './pin';
import { PinPad } from './PinPad';
import { useSensor } from './useSensor';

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

  useEffect(() => {
    hideFromRecents(enabled);
    // Turned off, or erased: turning it on again must not lock at once.
    if (!enabled) setLocked(false);
  }, [enabled]);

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
            <LockScreen
              biometric={Boolean(preferences?.biometric_enabled)}
              inFront={!covered}
              onUnlock={() => setLocked(false)}
            />
          )}
          {covered && !locked && <View style={styles.cover} />}
        </Overlay>
      )}
    </View>
  );
}

interface LockScreenProps {
  biometric: boolean;
  /** The app is in front and nothing covers it. */
  inFront: boolean;
  onUnlock: () => void;
}

function LockScreen({ biometric, onUnlock, inFront }: LockScreenProps) {
  const db = useDb();

  useEffect(() => {
    Keyboard.dismiss();
    // Back would otherwise walk through the screens underneath.
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => subscription.remove();
  }, []);

  const turnOff = async () => {
    await clearPin();
    new PreferencesRepository(db).update({ app_lock_enabled: 0, biometric_enabled: 0 });
    notifyDataChanged();
    onUnlock();
  };

  return (
    <Animated.View exiting={FadeOut.duration(SWAP_MS)} style={styles.lock}>
      <SafeAreaView style={styles.lockInside} accessibilityViewIsModal>
        {biometric ? (
          <PhoneLock inFront={inFront} onUnlock={onUnlock} onTurnOff={turnOff} />
        ) : (
          <PinLock onUnlock={onUnlock} onTurnOff={turnOff} />
        )}
      </SafeAreaView>
    </Animated.View>
  );
}

interface LockProps {
  onUnlock: () => void;
  onTurnOff: () => Promise<void>;
}

/** Opens with the fingerprint or face the phone knows, or else the phone's own screen lock. */
function PhoneLock({ inFront, onUnlock, onTurnOff }: LockProps & { inFront: boolean }) {
  const sensor = useSensor();
  const mounted = useRef(true);
  const asking = useRef(false);
  /** Turned away by the user, who then has to be the one to ask again. */
  const refused = useRef(false);

  const ask = async () => {
    if (asking.current) return;
    asking.current = true;
    const answer = await askPhone('Open your jar');
    asking.current = false;
    if (!mounted.current) return;
    // Android also calls it a refusal when the app is left with the question still open.
    refused.current = answer === 'no' && AppState.currentState !== 'background';
    if (answer === 'yes') onUnlock();
    if (answer === 'unprotected') {
      // Taking the screen lock off a phone needs that lock, so this is still its owner.
      await onTurnOff();
      showSlip(
        'Your jar is unlocked',
        'This phone no longer has a screen lock, so it can’t tell that it’s you. Set one up, then lock your jar again in Settings.',
      );
    }
  };

  useEffect(() => {
    mounted.current = true;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') refused.current = false;
    });
    return () => {
      mounted.current = false;
      subscription.remove();
    };
  }, []);

  // Asks when the lock appears, and again each time the user comes back to it.
  useEffect(() => {
    if (inFront && !refused.current) void ask();
  }, [inFront]);

  return (
    <>
      <Press
        onPress={ask}
        style={styles.lockText}
        accessibilityRole="button"
        accessibilityLabel="Your jar is closed. Open it."
      >
        <Sketch name={sensor?.finger === false ? 'restingJar' : 'thumbJar'} size={190} wash={colors.accentSoft} />
        <Text variant="voice" style={styles.closed}>
          Your jar is closed.
        </Text>
        <Text variant="body" color={colors.inkMuted} style={styles.center}>
          Only you can open it.
        </Text>
      </Press>
      <Button label={sensor ? `Open with ${sensor.name}` : 'Open'} size="lg" onPress={ask} />
    </>
  );
}

function PinLock({ onUnlock, onTurnOff }: LockProps) {
  const db = useDb();
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(false);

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
    const answer = await askPhone('Confirm it’s you to turn off the lock');
    if (answer === 'yes') await onTurnOff();
    if (answer !== 'unprotected') return;
    showSlip(
      'Your PIN can’t be recovered',
      'This phone has no screen lock to confirm it’s you. The only way back in is to erase the jar and start again.',
      [
        { label: 'Keep trying', quiet: true },
        { label: 'Erase everything', harm: true, onPress: () => void eraseEverything(db) },
      ],
    );
  };

  return (
    <>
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
      <Button variant="ghost" label="Forgot PIN" onPress={forgot} textStyle={{ color: colors.inkMuted }} />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  cover: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg },
  lock: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.bg,
  },
  lockInside: { flex: 1, justifyContent: 'space-evenly', alignItems: 'center', paddingHorizontal: 24 },
  closed: { textAlign: 'center', fontSize: 27, lineHeight: 38, marginTop: 14 },
  lockText: { gap: 6, alignItems: 'center' },
  center: { textAlign: 'center' },
});
