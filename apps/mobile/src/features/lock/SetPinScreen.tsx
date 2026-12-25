import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as LocalAuthentication from 'expo-local-authentication';
import { PreferencesRepository } from '@myhappyjar/core';
import { colors } from '@myhappyjar/ui';
import { ScreenHeader } from '../../components/ScreenHeader';
import { notifyDataChanged } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { PIN_LENGTH, savePin } from './pin';
import { PinPad } from './PinPad';

/** Choose a PIN, then repeat it. App lock turns on only once both match. */
export function SetPinScreen() {
  const db = useDb();
  const router = useRouter();
  const [first, setFirst] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const enter = async (value: string) => {
    setPin(value);
    if (value.length < PIN_LENGTH) return;

    if (first === null) {
      setFirst(value);
      setProblem(null);
      setPin('');
      return;
    }
    if (value !== first) {
      setFirst(null);
      setPin('');
      setProblem('Those didn’t match. Choose a PIN again.');
      return;
    }
    try {
      await savePin(value);
      const biometric = await LocalAuthentication.isEnrolledAsync().catch(() => false);
      new PreferencesRepository(db).update({ app_lock_enabled: 1, biometric_enabled: biometric ? 1 : 0 });
      notifyDataChanged();
      router.back();
    } catch {
      setFirst(null);
      setPin('');
      setProblem('Your PIN could not be saved, so app lock is still off. Try again.');
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <ScreenHeader
        title={first === null ? 'Choose a PIN' : 'Enter it once more'}
        subtitle={problem ?? 'You’ll need it to open your jar.'}
        dismiss="close"
      />
      <View style={styles.pad}>
        <PinPad value={pin} onChange={enter} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 24 },
  pad: { flex: 1, justifyContent: 'center' },
});
