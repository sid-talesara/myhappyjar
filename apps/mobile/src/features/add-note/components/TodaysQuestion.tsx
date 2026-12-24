import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Text, colors } from '@myhappyjar/ui';

/** What the jar asks when there is no prompt. */
export const PLAIN_QUESTION = 'What made you smile today?';

interface TodaysQuestionProps {
  /** Null when the user would rather write about something of their own. */
  prompt: string | null;
  /** False once the note is saved: its question then stays with it, or can be taken off. */
  canSwap: boolean;
  /** True once the user said it was a rough day. */
  gentle: boolean;
  onSwap: () => void;
  onRoughDay: () => void;
  onOwn: () => void;
}

/** The jar's question for the day, above the page. It is kept with the note that answers it. */
export function TodaysQuestion({ prompt, canSwap, gentle, onSwap, onRoughDay, onOwn }: TodaysQuestionProps) {
  const question = prompt ?? PLAIN_QUESTION;
  return (
    <View>
      <Animated.View key={question} entering={FadeIn.duration(260)}>
        <Text variant="voice" style={styles.question} accessibilityRole="header" accessibilityLiveRegion="polite">
          {question}
        </Text>
      </Animated.View>
      {prompt && (
        <View style={styles.choices}>
          {canSwap && <Choice label="Another one" onPress={onSwap} />}
          {canSwap && !gentle && <Choice label="Rough day?" hint="Asks something gentler" onPress={onRoughDay} />}
          <Choice label="My own" hint="Writes without a question" onPress={onOwn} />
        </View>
      )}
    </View>
  );
}

function Choice({ label, hint, onPress }: { label: string; hint?: string; onPress: () => void }) {
  return (
    <Pressable style={styles.choice} onPress={onPress} accessibilityRole="button" accessibilityHint={hint}>
      <Text variant="caption" color={colors.inkMuted} style={styles.label}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  question: { fontSize: 25, lineHeight: 37 },
  choices: { flexDirection: 'row', gap: 22 },
  choice: { minHeight: 44, justifyContent: 'center' },
  label: { textDecorationLine: 'underline' },
});
