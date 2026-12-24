import React, { forwardRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Controller, type Control } from 'react-hook-form';
import { colors, fontFamilies } from '@myhappyjar/ui';
import type { NoteColorEnum } from '@myhappyjar/core';
import type { AddNoteFormValues } from '../hooks/useAddNoteForm';

const CHAR_LIMIT = 150;
const LINE_HEIGHT = 30;
const LINES = 5;

interface NoteComposerProps {
  control: Control<AddNoteFormValues>;
  charCount: number;
  counterColor: string;
  color: NoteColorEnum;
}

/** The writing surface: a ruled sheet of paper in the note's own color. */
export const NoteComposer = forwardRef<View, NoteComposerProps>(function NoteComposer(
  { control, charCount, counterColor, color },
  ref,
) {
  return (
    <View>
      <View ref={ref} collapsable={false} style={[styles.paper, { backgroundColor: colors.noteColors[color] }]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {Array.from({ length: LINES }, (_, i) => (
          <View key={i} style={[styles.rule, { top: 14 + LINE_HEIGHT * (i + 1) }]} />
        ))}
      </View>
      <Controller
        control={control}
        name="text"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            style={styles.input}
            multiline
            maxLength={CHAR_LIMIT}
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            placeholder="A small good thing from today"
            placeholderTextColor={colors.inkMuted}
            textAlignVertical="top"
            scrollEnabled={false}
            accessibilityLabel="Today’s note"
          />
        )}
      />
      </View>
      <Text
        style={[styles.counter, { color: counterColor }]}
        accessibilityLabel={`${charCount} of ${CHAR_LIMIT} characters`}
      >
        {charCount}/{CHAR_LIMIT}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  paper: {
    borderRadius: 4,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
  },
  rule: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: 1,
    backgroundColor: 'rgba(44,35,26,0.09)',
  },
  input: {
    fontFamily: fontFamilies.handwritten,
    fontSize: 19,
    lineHeight: LINE_HEIGHT,
    color: colors.ink,
    minHeight: LINE_HEIGHT * LINES,
    padding: 0,
  },
  counter: { fontFamily: fontFamilies.sans, fontSize: 12, alignSelf: 'flex-end', marginTop: 6 },
});
