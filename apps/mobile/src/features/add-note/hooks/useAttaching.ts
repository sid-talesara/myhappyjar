import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { showSlip } from '../../../components/Slip';
import { setAudioUse } from '../../../services/sound';

export const MAX_SECONDS = 60;

function explainMicrophone() {
  showSlip('Microphone access is off', 'You can turn it on in your phone’s settings. Your note works without it too.', [
    { label: 'Not now', quiet: true },
    { label: 'Open settings', onPress: () => void Linking.openSettings() },
  ]);
  return false;
}

interface AttachingOptions {
  onImage: (uri: string) => void;
  onAudio: (uri: string) => void;
}

export type Attaching = ReturnType<typeof useAttaching>;

/** Choosing one photo, and one recording of up to a minute. Each answers whether it worked out. */
export function useAttaching({ onImage, onAudio }: AttachingOptions) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 200);
  const [recording, setRecording] = useState(false);
  const stopping = useRef(false);

  const pickImage = async (): Promise<boolean> => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (result.canceled) return false;
      onImage(result.assets[0].uri);
      return true;
    } catch {
      showSlip('That photo could not be added', 'Try another one, or save your note without it.');
      return false;
    }
  };

  const startRecording = async (): Promise<boolean> => {
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) return explainMicrophone();
      await setAudioUse('recording');
      await recorder.prepareToRecordAsync();
      recorder.record();
      stopping.current = false;
      setRecording(true);
      return true;
    } catch {
      void setAudioUse('sounds').catch(() => {});
      showSlip('Recording could not start', 'Another app may be using the microphone.');
      return false;
    }
  };

  const stopRecording = useCallback(async () => {
    if (stopping.current) return;
    stopping.current = true;
    try {
      await recorder.stop();
      if (recorder.uri) onAudio(recorder.uri);
    } catch {
      showSlip('That recording was not kept', 'Please try once more.');
    } finally {
      await setAudioUse('sounds').catch(() => {});
      setRecording(false);
    }
  }, [recorder, onAudio]);

  const seconds = recorderState.durationMillis / 1000;
  useEffect(() => {
    if (recording && seconds >= MAX_SECONDS) void stopRecording();
  }, [recording, seconds, stopRecording]);

  // Phones turn the microphone off for an app that is not on screen, which would record silence.
  useEffect(() => {
    if (!recording) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') void stopRecording();
    });
    return () => subscription.remove();
  }, [recording, stopRecording]);

  return { recording, seconds, pickImage, startRecording, stopRecording };
}
