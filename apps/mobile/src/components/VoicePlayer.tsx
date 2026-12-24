import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Pause, Play } from 'phosphor-react-native';
import { Text, colors } from '@myhappyjar/ui';
import { mediaUri } from '../services/media';

export function formatSeconds(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds || 0));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** Plays a note's recording. `source` is a stored media name or a fresh recording. */
export function VoicePlayer({ source }: { source: string }) {
  const player = useAudioPlayer(mediaUri(source));
  const status = useAudioPlayerStatus(player);

  useEffect(() => {
    if (status.didJustFinish) {
      player.pause();
      void player.seekTo(0);
    }
  }, [status.didJustFinish, player]);

  const toggle = async () => {
    if (status.playing) {
      player.pause();
      return;
    }
    // A recording is something the user asked to hear, so ignore the silent switch.
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    player.play();
  };

  const progress = status.duration > 0 ? Math.min(1, status.currentTime / status.duration) : 0;
  const Icon = status.playing ? Pause : Play;

  return (
    <Pressable
      onPress={toggle}
      style={styles.row}
      accessibilityRole="button"
      accessibilityLabel={status.playing ? 'Pause recording' : 'Play recording'}
    >
      <Icon size={22} weight="light" color={colors.ink} />
      <View style={styles.track}>
        <View style={[styles.played, { width: `${progress * 100}%` }]} />
      </View>
      <Text variant="caption" style={styles.time}>
        {formatSeconds(status.playing ? status.currentTime : status.duration)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, flex: 1 },
  track: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(44,35,26,0.16)' },
  played: { height: 3, borderRadius: 2, backgroundColor: colors.ink },
  time: { fontVariant: ['tabular-nums'] },
});
