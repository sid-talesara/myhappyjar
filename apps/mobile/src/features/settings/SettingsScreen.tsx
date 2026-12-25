import React from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { PreferencesRepository, type UpdatePreferencesInput } from '@myhappyjar/core';
import { Sketch, SketchLine, SketchSwitch, Text, colors, seedFrom, Press } from '@myhappyjar/ui';
import { ScreenHeader } from '../../components/ScreenHeader';
import { showSlip } from '../../components/Slip';
import { notifyDataChanged, useDataVersion } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { eraseEverything } from '../../services/erase';
import { useBackup } from '../backup/useBackup';
import { useSensor } from '../lock/useSensor';
import { canRecognize, tryRecognizing } from '../lock/phoneLock';
import { clearPin } from '../lock/pin';
import { HandwritingPicker } from './components/HandwritingPicker';
import { JarName } from './components/JarName';
import { PrivacyPromise } from './components/PrivacyPromise';

/** These open in the phone's browser. The app itself never goes online. */
const MAKER = 'https://hustlemonkey.in';
const PRIVACY_POLICY = 'https://myhappyjar.com/privacy';

export function SettingsScreen() {
  const db = useDb();
  const router = useRouter();
  useDataVersion();
  const { busy, save, restore } = useBackup();
  const repo = new PreferencesRepository(db);
  const preferences = repo.get();
  const locked = Boolean(preferences?.app_lock_enabled);
  const recognized = Boolean(preferences?.biometric_enabled);
  const sensor = useSensor()?.name ?? 'your fingerprint or face';

  const update = (input: UpdatePreferencesInput) => {
    repo.update(input);
    notifyDataChanged();
  };

  let lockDetail = `Open it with ${sensor}`;
  if (locked) lockDetail = recognized ? `Opens with ${sensor}, or your phone’s screen lock` : 'Opens with your PIN';

  const choosePin = () => router.push('/set-pin');

  const lockWithPhone = async () => {
    if (!(await canRecognize())) {
      showSlip(
        'Your phone doesn’t know you yet',
        'Add a fingerprint or face in your phone’s settings and come back, or lock your jar with a PIN.',
        [
          { label: 'Not now', quiet: true },
          { label: 'Use a PIN', onPress: choosePin },
        ],
      );
      return;
    }
    if (!(await tryRecognizing('Lock your jar'))) return;
    update({ app_lock_enabled: 1, biometric_enabled: 1 });
    await clearPin();
  };

  const toggleLock = async (on: boolean) => {
    if (on) {
      await lockWithPhone();
      return;
    }
    update({ app_lock_enabled: 0, biometric_enabled: 0 });
    await clearPin();
  };

  const confirmErase = () =>
    showSlip(
      'Delete everything?',
      'This removes every jar, note, photo, recording and streak from this phone. Only a backup you saved yourself can bring them back.',
      [
        { label: 'Keep my jar', quiet: true },
        {
          label: 'Delete everything',
          harm: true,
          onPress: () =>
            eraseEverything(db).catch(() => showSlip('Something was left behind', 'Please try deleting once more.')),
        },
      ],
    );

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader title="Settings" dismiss="back" />

        <Section title="Your handwriting">
          <HandwritingPicker value={preferences?.handwriting} onChange={(handwriting) => update({ handwriting })} />
          <JarName value={preferences?.owner_name ?? null} onChange={(owner_name) => update({ owner_name })} />
        </Section>

        <Section title="Privacy">
          <PrivacyPromise />
          <Toggle
            label="Lock your jar"
            detail={lockDetail}
            value={locked}
            onChange={toggleLock}
          />
          {locked && (
            <Action
              label={recognized ? 'Use a PIN instead' : 'Use a fingerprint or face instead'}
              detail={recognized ? 'Four numbers, only for your jar' : 'No PIN to remember'}
              onPress={recognized ? choosePin : lockWithPhone}
            />
          )}
          <Action
            label="Privacy policy"
            detail="Opens myhappyjar.com in your browser"
            onPress={() => void Linking.openURL(PRIVACY_POLICY)}
          />
        </Section>

        <Section title="Writing">
          <Toggle
            label="Daily prompt"
            detail="Offer a question when you start a note"
            value={Boolean(preferences?.prompt_enabled)}
            onChange={(on) => update({ prompt_enabled: on ? 1 : 0 })}
          />
          <Toggle
            label="Sounds"
            detail="Only three, all quiet: a fold, a landing, a seal"
            value={Boolean(preferences?.sound_enabled)}
            onChange={(on) => update({ sound_enabled: on ? 1 : 0 })}
          />
          <Toggle
            label="Haptics"
            detail="Feel the note fold and land"
            value={Boolean(preferences?.haptics_enabled)}
            onChange={(on) => update({ haptics_enabled: on ? 1 : 0 })}
          />
        </Section>

        <Section title="Your notes">
          <Action
            label="Save a backup"
            detail={
              busy === 'saving'
                ? 'Gathering your notes, photos and recordings…'
                : 'One file with everything, kept where you choose. Anyone with the file can open it.'
            }
            onPress={save}
          />
          <Action
            label="Restore a backup"
            detail={
              busy === 'restoring'
                ? 'Putting your notes back…'
                : 'Adds the notes from a backup. Days you have already written stay as they are.'
            }
            onPress={() => void restore()}
          />
          <Action label="Delete everything" detail="Erase this app’s data and start over" onPress={confirmErase} />
        </Section>

        <Press
          onPress={() => void Linking.openURL(MAKER)}
          style={styles.maker}
          accessibilityRole="link"
          accessibilityHint="Opens hustlemonkey.in in your browser"
        >
          <Text variant="handwritten" style={styles.makerName}>
            Made by Hustle Monkey
          </Text>
          <Text variant="caption" color={colors.inkMuted}>
            hustlemonkey.in
          </Text>
        </Press>
        <Text variant="caption" color={colors.inkMuted} style={styles.version}>
          My Happy Jar {Constants.expoConfig?.version}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="caption" color={colors.inkMuted} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function RowText({ label, detail }: { label: string; detail: string }) {
  return (
    <View style={styles.rowText}>
      <Text variant="body">{label}</Text>
      <Text variant="caption" color={colors.inkMuted}>
        {detail}
      </Text>
    </View>
  );
}

interface ToggleProps {
  label: string;
  detail: string;
  value: boolean;
  onChange: (on: boolean) => void;
}

function Toggle({ label, detail, value, onChange }: ToggleProps) {
  return (
    <View style={styles.row}>
      <RowText label={label} detail={detail} />
      <SketchSwitch value={value} onValueChange={onChange} accessibilityLabel={label} accessibilityHint={detail} />
      <SketchLine color={colors.paperAlt} seed={seedFrom(label)} style={styles.rule} />
    </View>
  );
}

function Action({ label, detail, onPress }: { label: string; detail: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} style={styles.row} accessibilityRole="button" accessibilityHint={detail}>
      <RowText label={label} detail={detail} />
      <Sketch name="next" size={20} color={colors.inkMuted} />
      <SketchLine color={colors.paperAlt} seed={seedFrom(label)} style={styles.rule} />
    </Press>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 24, paddingBottom: 32 },
  section: { marginBottom: 26 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 68,
    paddingVertical: 10,
  },
  rule: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  rowText: { flex: 1 },
  maker: { alignItems: 'center', minHeight: 56, justifyContent: 'center' },
  makerName: { fontSize: 19, lineHeight: 28 },
  version: { textAlign: 'center', marginTop: 6 },
});
