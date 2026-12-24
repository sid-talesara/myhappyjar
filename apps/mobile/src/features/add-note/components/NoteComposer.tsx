import React, { forwardRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Controller, type Control } from 'react-hook-form';
import { SketchSheet, colors, fontFamilies } from '@myhappyjar/ui';
import type { NoteColorEnum } from '@myhappyjar/core';
import { RuledPaper, pageStyle, usePageLines } from '../../../components/NotePage';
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
  const { writing, height } = usePageLines();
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
                style={[styles.input, writing, { minHeight: height }]}
                allowFontScaling={false}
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
    color: colors.ink,
    padding: 0,
  },
  counter: { fontFamily: fontFamilies.sans, fontSize: 12, alignSelf: 'flex-end', marginTop: 6 },
});
