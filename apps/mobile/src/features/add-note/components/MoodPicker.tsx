import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { NOTE_COLORS, type NoteColorEnum } from '@myhappyjar/core';
import { Text, colors, fontFamilies } from '@myhappyjar/ui';
import { FoldedNote } from '../../jar/components/FoldedNote';
import { playSound } from '../../../services/sound';
import { MOODS } from '../moods';

interface MoodPickerProps {
  value: NoteColorEnum;
  onChange: (color: NoteColorEnum) => void;
  /** For use over the lamp-lit scene. */
  onDark?: boolean;
}

/** How the moment felt. The mood decides the color of the paper, and the shape it folds into. */
export function MoodPicker({ value, onChange, onDark }: MoodPickerProps) {
  const [strong, quiet] = onDark ? ['#F5F0E8', '#CFC2B0'] : [colors.ink, colors.inkMuted];
  return (
    <View>
      <Text variant="caption" color={quiet}>
        How did it feel?
      </Text>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="How did it feel?">
        {NOTE_COLORS.map((color) => {
          const { name } = MOODS[color];
          const selected = color === value;
          return (
            <Pressable
              key={color}
              onPress={() => {
                playSound('press');
                onChange(color);
              }}
              style={styles.mood}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityState={{ checked: selected }}
            >
              <View style={[styles.shape, selected && styles.lifted]}>
                <FoldedNote mood={color} size={50} />
              </View>
              <Text
                variant="caption"
                numberOfLines={1}
                adjustsFontSizeToFit
                color={selected ? strong : quiet}
                style={selected ? styles.nameSelected : styles.name}
              >
                {name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, marginTop: 8 },
  mood: { flex: 1, alignItems: 'center', gap: 4 },
  shape: { opacity: 0.62 },
  lifted: { opacity: 1, transform: [{ rotate: '-5deg' }, { scale: 1.16 }] },
  name: { fontSize: 12 },
  nameSelected: { fontSize: 12, fontFamily: fontFamilies.sansMedium },
});
