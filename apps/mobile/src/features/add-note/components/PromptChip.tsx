import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Sketch, SketchBox, Text, colors } from '@myhappyjar/ui';

interface PromptChipProps {
  prompt: string;
  /** True once the user chose to answer it; it then becomes part of the note. */
  active: boolean;
  onUse: () => void;
  onDismiss: () => void;
}

/** The prompt of the day. Answering it pins the question above the user's words. */
export function PromptChip({ prompt, active, onUse, onDismiss }: PromptChipProps) {
  return (
    <SketchBox fill={colors.bg} radius={8} seed={4} style={styles.container}>
      <Pressable
        style={styles.body}
        onPress={onUse}
        disabled={active}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        accessibilityHint={active ? undefined : 'Answers this prompt in your note'}
      >
        <Text variant="handwritten" color={colors.inkMuted}>
          {active ? 'Answering today’s prompt' : 'A prompt, if you’d like one'}
        </Text>
        <Text variant="body" style={styles.prompt}>
          {prompt}
        </Text>
      </Pressable>
      <Pressable
        onPress={onDismiss}
        style={styles.dismiss}
        accessibilityRole="button"
        accessibilityLabel={active ? 'Stop answering the prompt' : 'Dismiss prompt'}
      >
        <Sketch name="close" size={18} color={colors.inkMuted} />
      </Pressable>
    </SketchBox>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row' },
  body: { flex: 1, paddingVertical: 10, paddingLeft: 14 },
  prompt: { fontSize: 15, lineHeight: 21 },
  dismiss: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
