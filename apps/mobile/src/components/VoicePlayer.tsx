import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Sketch, Text, colors } from '@myhappyjar/ui';
import { mediaUri } from '../services/media';
import { setAudioUse } from '../services/sound';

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
      void setAudioUse('sounds');
    }
  }, [status.didJustFinish, player]);
  const playing = useRef(false);
  playing.current = status.playing;
  useEffect(
    () => () => {
      // Leaving while it plays gives the audio back.
      if (playing.current) void setAudioUse('sounds');
    },
    [],
  );

  const toggle = async () => {
    if (status.playing) {
      player.pause();
      void setAudioUse('sounds');
      return;
    }
    await setAudioUse('playback');
    player.play();
  };

  const progress = status.duration > 0 ? Math.min(1, status.currentTime / status.duration) : 0;

  return (
    <Pressable
      onPress={toggle}
      style={styles.row}
      accessibilityRole="button"
      accessibilityLabel={status.playing ? 'Pause recording' : 'Play recording'}
    >
      <Sketch name={status.playing ? 'pause' : 'play'} size={24} />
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
  // Not `flex: 1`, which leaves it without any height on a phone when it stands in a column.
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, flexGrow: 1, flexShrink: 1 },
  track: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(44,35,26,0.16)' },
  played: { height: 3, borderRadius: 2, backgroundColor: colors.ink },
  time: { fontVariant: ['tabular-nums'] },
});
