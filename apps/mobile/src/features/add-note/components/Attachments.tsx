import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { Sketch, SketchBox, Text, colors, seedFrom, type DrawingName } from '@myhappyjar/ui';
import { VoicePlayer, formatSeconds } from '../../../components/VoicePlayer';
import { playSound, setAudioUse } from '../../../services/sound';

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
      if (!result.canceled) {
        onImageChange(result.assets[0].uri);
        playSound('slide');
      }
    } catch {
      Alert.alert('That photo could not be added', 'Try another one, or save your note without it.');
    }
  };

  const startRecording = async () => {
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) return explainPermission('Microphone');
      await setAudioUse('recording');
      await recorder.prepareToRecordAsync();
      recorder.record();
      stopping.current = false;
      setRecording(true);
      onRecordingChange(true);
    } catch {
      void setAudioUse('sounds').catch(() => {});
      Alert.alert('Recording could not start', 'Another app may be using the microphone.');
    }
  };

  const stopRecording = useCallback(async () => {
    if (stopping.current) return;
    stopping.current = true;
    try {
      await recorder.stop();
      if (recorder.uri) onAudioChange(recorder.uri);
    } catch {
      Alert.alert('That recording was not kept', 'Please try once more.');
    } finally {
      await setAudioUse('sounds').catch(() => {});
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
      {audio && (
        <SketchBox fill={colors.bg} radius={8} seed={2} style={styles.voice}>
          <VoicePlayer key={audio} source={audio} />
          <Pressable
            onPress={() => onAudioChange(null)}
            style={styles.remove}
            accessibilityRole="button"
            accessibilityLabel="Remove recording"
          >
            <Sketch name="close" size={18} />
          </Pressable>
        </SketchBox>
      )}
      {recording ? (
        <Pressable onPress={stopRecording} accessibilityRole="button" accessibilityLabel="Stop recording">
          <SketchBox
            fill={colors.bg}
            line={colors.accentWarm}
            radius={8}
            seed={2}
            style={[styles.voice, styles.recording]}
          >
            <Sketch name="stop" size={24} color={colors.accentWarm} />
            <Text variant="body" style={styles.recordingText}>
              Recording. Tap to stop.
            </Text>
            <Text variant="caption" style={styles.time}>
              {formatSeconds(seconds)} of {formatSeconds(MAX_SECONDS)}
            </Text>
          </SketchBox>
        </Pressable>
      ) : (
        <View style={styles.buttons}>
          {!image && <AttachButton drawing="photo" label="Photo" onPress={() => pickImage('library')} />}
          {!image && <AttachButton drawing="camera" label="Camera" onPress={() => pickImage('camera')} />}
          {!audio && <AttachButton drawing="microphone" label="Voice" onPress={startRecording} />}
        </View>
      )}
    </View>
  );
}

function AttachButton({ drawing, label, onPress }: { drawing: DrawingName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.attachSpot, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Add ${label.toLowerCase()}`}
    >
      <SketchBox fill={colors.bg} line={colors.ink} lineWidth={1.4} seed={seedFrom(label)} style={styles.attach}>
        <Sketch name={drawing} size={26} />
        <Text variant="caption">{label}</Text>
      </SketchBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  buttons: { flexDirection: 'row', gap: 8 },
  attachSpot: { flex: 1 },
  attach: {
    height: 48,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  voice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 14,
  },
  recording: { minHeight: 48, paddingRight: 14 },
  recordingText: { flex: 1, fontSize: 15 },
  time: { fontVariant: ['tabular-nums'] },
});
