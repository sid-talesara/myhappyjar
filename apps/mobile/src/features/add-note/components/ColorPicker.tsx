/**
 * ColorPicker — the six paper colors.
 * Active swatch: 2px ink ring offset by 2px (halo effect via box shadow / outline view).
 */
import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { colors, noteColorNames } from '@myhappyjar/ui';
import { NOTE_COLORS, type NoteColorEnum } from '@myhappyjar/core';

const COLOR_HEX = colors.noteColors;

interface ColorPickerProps {
  value: NoteColorEnum;
  onChange: (color: NoteColorEnum) => void;
  editable?: boolean;
}

export function ColorPicker({ value, onChange, editable = true }: ColorPickerProps) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Note color">
      {NOTE_COLORS.map((color) => {
        const selected = color === value;
        return (
          <View
            key={color}
            style={[
              styles.swatchWrapper,
              selected && styles.swatchWrapperSelected,
            ]}
          >
            <Pressable
              onPress={() => editable && onChange(color)}
              accessibilityRole="radio"
              accessibilityLabel={noteColorNames[color]}
              accessibilityState={{ checked: selected }}
              style={({ pressed }) => [
                styles.swatch,
                { backgroundColor: COLOR_HEX[color] },
                pressed && styles.swatchPressed,
              ]}
              hitSlop={8}
            />
          </View>
        );
      })}
    </View>
  );
}

const SWATCH_SIZE = 36;
// Ring: 2px ink border, 2px offset (gap) — achieved via a wrapper view
const RING_OFFSET = 2;
const RING_BORDER = 2;
const WRAPPER_SELECTED_SIZE = SWATCH_SIZE + (RING_OFFSET + RING_BORDER) * 2;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  swatchWrapper: {
    width: SWATCH_SIZE,
    height: SWATCH_SIZE,
    borderRadius: SWATCH_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchWrapperSelected: {
    // Halo ring: transparent gap then ink border
    width: WRAPPER_SELECTED_SIZE,
    height: WRAPPER_SELECTED_SIZE,
    borderRadius: WRAPPER_SELECTED_SIZE / 2,
    borderWidth: RING_BORDER,
    borderColor: '#2C231A', // ink
    // Box-model: the swatch sits inside with the ring-offset gap visible
    backgroundColor: 'transparent',
    // Compensate wrapper size growth with negative margin so row spacing stays uniform
    marginHorizontal: -(RING_OFFSET + RING_BORDER),
  },
  swatch: {
    width: SWATCH_SIZE,
    height: SWATCH_SIZE,
    borderRadius: SWATCH_SIZE / 2,
  },
  swatchCreamOutline: {
    borderWidth: 1,
    borderColor: 'rgba(44,35,26,0.18)', // separates the pale swatches from the sheet
  },
  swatchPressed: {
    opacity: 0.75,
  },
});
