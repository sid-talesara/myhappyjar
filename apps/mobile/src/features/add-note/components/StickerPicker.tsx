import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { Sketch, SketchBox, colors, seedFrom } from '@myhappyjar/ui';
import { STICKERS, stickerFor } from '../../../components/stickers';
import { playSound } from '../../../services/sound';

interface StickerPickerProps {
  value: string | null | undefined;
  onChange: (emoji: string | null) => void;
}

/** One row of small drawings for the corner of the note. Tapping the chosen one again removes it. */
export function StickerPicker({ value, onChange }: StickerPickerProps) {
  // An emoji from an earlier version has no drawing. Keep it visible, so it can still be removed.
  const unknown = value && !stickerFor(value) ? [{ emoji: value, name: value, drawing: null, tint: '' }] : [];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {[...unknown, ...STICKERS].map(({ emoji, name, drawing, tint }) => {
        const selected = emoji === value;
        return (
          <Pressable
            key={emoji}
            onPress={() => {
              playSound('press');
              onChange(selected ? null : emoji);
            }}
            accessibilityRole="button"
            accessibilityLabel={name}
            accessibilityState={{ selected }}
          >
            <SketchBox
              fill={selected ? colors.bg : undefined}
              line={selected ? colors.ink : undefined}
              lineWidth={1.4}
              radius={9}
              seed={seedFrom(name)}
              style={[styles.choice, selected && styles.selected]}
            >
              {drawing ? <Sketch name={drawing} size={32} wash={tint} /> : <Text style={styles.emoji}>{emoji}</Text>}
            </SketchBox>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Bleeds to the sheet's edges so the row reads as scrollable.
  scroll: { marginHorizontal: -20 },
  row: { paddingHorizontal: 14, gap: 2 },
  choice: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  selected: { transform: [{ rotate: '-4deg' }] },
  emoji: { fontSize: 24 },
});
