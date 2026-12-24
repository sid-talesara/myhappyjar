import React, { forwardRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Controller, type Control } from 'react-hook-form';
import { SketchSheet, colors, fontFamilies, useTheme } from '@myhappyjar/ui';
import type { NoteColorEnum } from '@myhappyjar/core';
import { LINES, LINE_HEIGHT, RuledPaper, pageStyle } from '../../../components/NotePage';
import { playWriting } from '../../../services/sound';
import type { AddNoteFormValues } from '../hooks/useAddNoteForm';

const CHAR_LIMIT = 150;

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
  const { note } = useTheme().typeScale;
  return (
    <View>
      <View>
        <View ref={ref} collapsable={false} style={[pageStyle, { backgroundColor: colors.noteColors[color] }]}>
          <RuledPaper color={color} />
          <Controller
            control={control}
            name="text"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={[styles.input, { fontFamily: note.fontFamily, fontSize: note.fontSize }]}
                multiline
                maxLength={CHAR_LIMIT}
                value={value}
                onChangeText={(text) => {
                  if (text.length > (value ?? '').length) playWriting();
                  onChange(text);
                }}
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
        {/* The outline is not part of the page that folds, so it sits over it, reaching past the edges. */}
        <SketchSheet seed={3} style={styles.outline} pointerEvents="none" />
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
  outline: { position: 'absolute', top: -5, bottom: -5, left: -5, right: -5 },
  input: {
    lineHeight: LINE_HEIGHT,
    color: colors.ink,
    minHeight: LINE_HEIGHT * LINES,
    padding: 0,
  },
  counter: { fontFamily: fontFamilies.sans, fontSize: 12, alignSelf: 'flex-end', marginTop: 6 },
});
