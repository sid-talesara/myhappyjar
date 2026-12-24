import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { X } from 'phosphor-react-native';
import { Text, colors } from '@myhappyjar/ui';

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
    <View style={styles.container}>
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
        <X size={18} weight="light" color={colors.inkMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderRadius: 8,
  },
  body: { flex: 1, paddingVertical: 10, paddingLeft: 14 },
  prompt: { fontSize: 15, lineHeight: 21 },
  dismiss: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
