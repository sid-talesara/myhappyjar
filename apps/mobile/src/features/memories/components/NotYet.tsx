import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Button, Text } from '@myhappyjar/ui';
import { useScreenSize } from '../../../hooks/useScreenSize';
import { Written } from '../../../components/Written';
import { CHALK, QUIET_CHALK } from '../../../theme/lamp';
import type { Waiting } from '../waiting';

interface NotYetProps {
  waiting: Waiting;
  /** Today still has no note, so writing one is something to do instead. */
  onWrite?: () => void;
  onBack: () => void;
}

/** The lid is off, but nothing can come out yet. The jar says why, and when. */
export function NotYet({ waiting, onWrite, onBack }: NotYetProps) {
  const { height } = useScreenSize();
  return (
    <View style={[styles.words, { top: height * 0.58 }]} pointerEvents="box-none">
      <Written color={CHALK} delay={600}>
        {waiting.line}
      </Written>
      <Animated.View entering={FadeIn.delay(1700).duration(400)} style={styles.rest}>
        <Text variant="body" color={QUIET_CHALK} style={styles.detail}>
          {waiting.detail}
        </Text>
        {onWrite && <Button variant="secondary" label="Write today’s note" onPress={onWrite} />}
        <Button variant="ghost" label="Close the lid" onPress={onBack} textStyle={styles.quiet} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  words: { position: 'absolute', left: 28, right: 28, gap: 8 },
  rest: { alignItems: 'center', gap: 8 },
  detail: { textAlign: 'center', maxWidth: 320, marginBottom: 8 },
  quiet: { color: QUIET_CHALK, fontSize: 15 },
});
