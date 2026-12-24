import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Sketch, SketchSheet, Text, colors } from '@myhappyjar/ui';

interface PromptChipProps {
  prompt: string;
  /** True once the user chose to answer it; it then becomes part of the note. */
  active: boolean;
  /** True once the user said it was a rough day. */
  gentle: boolean;
  onUse: () => void;
  onSwap: () => void;
  onRoughDay: () => void;
  onDismiss: () => void;
}

function heading(active: boolean, gentle: boolean) {
  if (active) return 'Answering today’s prompt';
  return gentle ? 'Something gentler' : 'A prompt, if you’d like one';
}

/** The prompt of the day. Answering it pins the question above the user's words. */
export function PromptChip({ prompt, active, gentle, onUse, onSwap, onRoughDay, onDismiss }: PromptChipProps) {
  return (
    <SketchSheet fill={colors.bg} line={`${colors.ink}80`} lineWidth={1.2} seed={4} style={styles.container}>
      <View style={styles.body}>
        <Pressable
          style={[styles.question, active && styles.answering]}
          onPress={onUse}
          disabled={active}
          accessibilityRole="button"
          accessibilityState={{ selected: active }}
          accessibilityHint={active ? undefined : 'Answers this prompt in your note'}
          accessibilityLiveRegion="polite"
        >
          <Text variant="handwritten" color={colors.inkMuted}>
            {heading(active, gentle)}
          </Text>
          <Text variant="body" style={styles.prompt}>
            {prompt}
          </Text>
        </Pressable>
        {!active && (
          <View style={styles.choices}>
            <Choice label="Another one" onPress={onSwap} />
            {!gentle && <Choice label="Rough day?" hint="Shows a gentler prompt" onPress={onRoughDay} />}
          </View>
        )}
      </View>
      <Pressable
        onPress={onDismiss}
        style={styles.dismiss}
        accessibilityRole="button"
        accessibilityLabel={active ? 'Stop answering the prompt' : 'Dismiss prompt'}
      >
        <Sketch name="close" size={18} color={colors.inkMuted} />
      </Pressable>
    </SketchSheet>
  );
}

function Choice({ label, hint, onPress }: { label: string; hint?: string; onPress: () => void }) {
  return (
    <Pressable style={styles.choice} onPress={onPress} accessibilityRole="button" accessibilityHint={hint}>
      <Text variant="caption" color={colors.inkMuted} style={styles.choiceLabel}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row' },
  body: { flex: 1, paddingLeft: 18 },
  question: { paddingTop: 10 },
  answering: { paddingBottom: 16 },
  prompt: { fontSize: 15, lineHeight: 21 },
  choices: { flexDirection: 'row', gap: 22 },
  choice: { minHeight: 44, justifyContent: 'center' },
  choiceLabel: { textDecorationLine: 'underline' },
  dismiss: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
