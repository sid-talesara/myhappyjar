import React, { forwardRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Controller, type Control } from 'react-hook-form';
import { SketchLine, SketchSheet, colors, fontFamilies, useTheme } from '@myhappyjar/ui';
import type { NoteColorEnum } from '@myhappyjar/core';
import { playWriting } from '../../../services/sound';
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
  const { note } = useTheme().typeScale;
  return (
    <View>
      <View>
        <View ref={ref} collapsable={false} style={[styles.paper, { backgroundColor: colors.noteColors[color] }]}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <SketchSheet pencil={colors.notePencils[color]} line={null} seed={3} style={StyleSheet.absoluteFill} />
            {Array.from({ length: LINES }, (_, i) => (
              <SketchLine
                key={i}
                color="rgba(44,35,26,0.2)"
                lineWidth={1.1}
                seed={i + 1}
                style={[styles.rule, { top: 12 + LINE_HEIGHT * (i + 1) }]}
              />
            ))}
          </View>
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
  paper: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
  },
  outline: { position: 'absolute', top: -5, bottom: -5, left: -5, right: -5 },
  rule: {
    position: 'absolute',
    left: 16,
    right: 16,
  },
  input: {
    lineHeight: LINE_HEIGHT,
    color: colors.ink,
    minHeight: LINE_HEIGHT * LINES,
    padding: 0,
  },
  counter: { fontFamily: fontFamilies.sans, fontSize: 12, alignSelf: 'flex-end', marginTop: 6 },
});
