import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { NOTE_COLORS, type NoteColorEnum } from '@myhappyjar/core';
import { Sketch, SketchSheet, Text, colors, fontFamilies } from '@myhappyjar/ui';
import { MOODS } from '../moods';

interface MoodPickerProps {
  value: NoteColorEnum;
  onChange: (color: NoteColorEnum) => void;
}

/** How the moment felt. The mood decides the color of the paper. */
export function MoodPicker({ value, onChange }: MoodPickerProps) {
  return (
    <View>
      <Text variant="caption" color={colors.inkMuted}>
        How did it feel?
      </Text>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="How did it feel?">
        {NOTE_COLORS.map((color, index) => {
          const { name, drawing } = MOODS[color];
          const selected = color === value;
          return (
            <Pressable
              key={color}
              onPress={() => onChange(color)}
              style={styles.mood}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityState={{ checked: selected }}
            >
              <SketchSheet
                fill={colors.noteColors[color]}
                pencil={colors.notePencils[color]}
                line={selected ? colors.ink : `${colors.ink}59`}
                lineWidth={selected ? 1.8 : 1.2}
                seed={index + 1}
                style={[styles.scrap, selected && styles.lifted]}
              >
                <Sketch name={drawing} size={28} />
              </SketchSheet>
              <Text
                variant="caption"
                numberOfLines={1}
                adjustsFontSizeToFit
                color={selected ? colors.ink : colors.inkMuted}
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
  scrap: { width: '100%', height: 52, alignItems: 'center', justifyContent: 'center' },
  lifted: { transform: [{ rotate: '-3deg' }, { translateY: -2 }] },
  name: { fontSize: 12 },
  nameSelected: { fontSize: 12, fontFamily: fontFamilies.sansMedium },
});
