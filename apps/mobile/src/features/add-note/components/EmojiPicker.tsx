import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { colors } from '@myhappyjar/ui';

const CHOICES = ['😊', '🥰', '😂', '🥹', '😌', '🎉', '🌞', '🌧️', '🌻', '🍃', '☕', '🍜', '🎵', '📚', '🏡', '🐾', '✈️', '💪', '🫶', '✨'];

interface EmojiPickerProps {
  value: string | null | undefined;
  onChange: (emoji: string | null) => void;
}

/** One row of feelings and small things. Tapping the chosen one again clears it. */
export function EmojiPicker({ value, onChange }: EmojiPickerProps) {
  // Keep an emoji saved by an earlier version visible, so it can still be removed.
  const choices = value && !CHOICES.includes(value) ? [value, ...CHOICES] : CHOICES;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {choices.map((emoji) => {
        const selected = emoji === value;
        return (
          <Pressable
            key={emoji}
            onPress={() => onChange(selected ? null : emoji)}
            style={[styles.choice, selected && styles.selected]}
            accessibilityRole="button"
            accessibilityLabel={emoji}
            accessibilityState={{ selected }}
          >
            <Text style={styles.emoji}>{emoji}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Bleeds to the sheet's edges so the row reads as scrollable.
  scroll: { marginHorizontal: -20 },
  row: { paddingHorizontal: 16, gap: 2 },
  choice: {
    width: 44,
    height: 44,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { borderColor: colors.ink, backgroundColor: colors.bg },
  emoji: { fontSize: 24 },
});
