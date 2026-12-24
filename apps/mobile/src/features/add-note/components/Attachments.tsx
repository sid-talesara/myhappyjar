import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { Camera, Image as ImageIcon, Microphone, Stop, X, type Icon } from 'phosphor-react-native';
import { Text, colors } from '@myhappyjar/ui';
import { mediaUri } from '../../../services/media';
import { VoicePlayer, formatSeconds } from '../../../components/VoicePlayer';

const MAX_SECONDS = 60;

function explainPermission(what: string) {
  Alert.alert(`${what} access is off`, 'You can turn it on in Settings. Your note works without it too.', [
    { text: 'Not now', style: 'cancel' },
    { text: 'Open Settings', onPress: () => void Linking.openSettings() },
  ]);
}

interface AttachmentsProps {
  image: string | null | undefined;
  audio: string | null | undefined;
  onImageChange: (uri: string | null) => void;
  onAudioChange: (uri: string | null) => void;
  onRecordingChange: (recording: boolean) => void;
}

/** One optional photo and one optional recording of up to a minute. */
export function Attachments({ image, audio, onImageChange, onAudioChange, onRecordingChange }: AttachmentsProps) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 200);
  const [recording, setRecording] = useState(false);
  const stopping = useRef(false);

  const pickImage = async (from: 'camera' | 'library') => {
    try {
      if (from === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) return explainPermission('Camera');
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
      const result =
        from === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled) onImageChange(result.assets[0].uri);
    } catch {
      Alert.alert('That photo could not be added', 'Try another one, or save your note without it.');
    }
  };

  const startRecording = async () => {
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) return explainPermission('Microphone');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      stopping.current = false;
      setRecording(true);
      onRecordingChange(true);
    } catch {
      Alert.alert('Recording could not start', 'Another app may be using the microphone.');
    }
  };

  const stopRecording = useCallback(async () => {
    if (stopping.current) return;
    stopping.current = true;
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      if (recorder.uri) onAudioChange(recorder.uri);
    } catch {
      Alert.alert('That recording was not kept', 'Please try once more.');
    } finally {
      setRecording(false);
      onRecordingChange(false);
    }
  }, [recorder, onAudioChange, onRecordingChange]);

  const seconds = recorderState.durationMillis / 1000;
  useEffect(() => {
    if (recording && seconds >= MAX_SECONDS) void stopRecording();
  }, [recording, seconds, stopRecording]);

  return (
    <View style={styles.container}>
      {image && (
        <View style={styles.photoFrame}>
          <Image source={{ uri: mediaUri(image) }} style={styles.photo} accessibilityLabel="Attached photo" />
          <RemoveButton label="Remove photo" onPress={() => onImageChange(null)} style={styles.removePhoto} />
        </View>
      )}
      {audio && (
        <View style={styles.voice}>
          <VoicePlayer key={audio} source={audio} />
          <RemoveButton label="Remove recording" onPress={() => onAudioChange(null)} />
        </View>
      )}
      {recording ? (
        <Pressable
          onPress={stopRecording}
          style={[styles.voice, styles.recording]}
          accessibilityRole="button"
          accessibilityLabel="Stop recording"
        >
          <Stop size={22} weight="regular" color={colors.accentWarm} />
          <Text variant="body" style={styles.recordingText}>
            Recording. Tap to stop.
          </Text>
          <Text variant="caption" style={styles.time}>
            {formatSeconds(seconds)} of {formatSeconds(MAX_SECONDS)}
          </Text>
        </Pressable>
      ) : (
        <View style={styles.buttons}>
          {!image && <AttachButton icon={ImageIcon} label="Photo" onPress={() => pickImage('library')} />}
          {!image && <AttachButton icon={Camera} label="Camera" onPress={() => pickImage('camera')} />}
          {!audio && <AttachButton icon={Microphone} label="Voice" onPress={startRecording} />}
        </View>
      )}
    </View>
  );
}

function AttachButton({ icon: IconComponent, label, onPress }: { icon: Icon; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.attach, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Add ${label.toLowerCase()}`}
    >
      <IconComponent size={22} weight="light" color={colors.ink} />
      <Text variant="caption">{label}</Text>
    </Pressable>
  );
}

function RemoveButton({ label, onPress, style }: { label: string; onPress: () => void; style?: object }) {
  return (
    <Pressable onPress={onPress} style={[styles.remove, style]} accessibilityRole="button" accessibilityLabel={label}>
      <X size={18} weight="light" color={colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  buttons: { flexDirection: 'row', gap: 8 },
  attach: {
    flex: 1,
    height: 48,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: colors.bg,
  },
  pressed: { opacity: 0.7 },
  photoFrame: { borderRadius: 4, overflow: 'hidden' },
  photo: { width: '100%', height: 180, backgroundColor: colors.paperAlt },
  removePhoto: { position: 'absolute', top: 6, right: 6, backgroundColor: colors.bg, borderRadius: 8 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  voice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 14,
    borderRadius: 8,
    backgroundColor: colors.bg,
  },
  recording: { minHeight: 48, paddingRight: 14 },
  recordingText: { flex: 1, fontSize: 15 },
  time: { fontVariant: ['tabular-nums'] },
});
