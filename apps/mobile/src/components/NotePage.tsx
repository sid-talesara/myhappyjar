import React, { forwardRef } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import type { NoteColorEnum } from '@myhappyjar/core';
import { SketchLine, SketchSheet, Text, colors, useTheme } from '@myhappyjar/ui';

const LINE_HEIGHT = 30;
const LINES = 5;

/** The room a page's words have around them. */
export const pageStyle = { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 } as const;

/**
 * Words and ruled lines have to grow by exactly the same amount, or the words leave their lines. Phones
 * scale large text by less than they say, so the page follows the phone's text size itself, and its
 * text must not be scaled again.
 */
export function usePageLines() {
  const scale = Math.min(1.3, Math.max(0.85, useWindowDimensions().fontScale));
  const { note } = useTheme().typeScale;
  const lineHeight = LINE_HEIGHT * scale;
  return {
    writing: { fontFamily: note.fontFamily, fontSize: note.fontSize * scale, lineHeight },
    lineHeight,
    height: lineHeight * LINES,
  };
}

/** Colored pencil and ruled lines, filling a page. */
export function RuledPaper({ color }: { color: NoteColorEnum }) {
  const { lineHeight } = usePageLines();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <SketchSheet pencil={colors.notePencils[color]} line={null} seed={3} style={StyleSheet.absoluteFill} />
      {Array.from({ length: LINES }, (_, i) => (
        <SketchLine
          key={i}
          color="rgba(44,35,26,0.2)"
          lineWidth={1.1}
          seed={i + 1}
          style={[styles.rule, { top: pageStyle.paddingTop - 2 + lineHeight * (i + 1) }]}
        />
      ))}
    </View>
  );
}

/** A written page, exactly as it looked when it was folded. */
export const NotePage = forwardRef<View, { text: string; color: NoteColorEnum }>(function NotePage(
  { text, color },
  ref,
) {
  const { writing, height } = usePageLines();
  return (
    <View ref={ref} collapsable={false} style={[pageStyle, { backgroundColor: colors.noteColors[color] }]}>
      <RuledPaper color={color} />
      <Text variant="note" color={colors.ink} allowFontScaling={false} style={{ ...writing, minHeight: height }}>
        {text}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  rule: { position: 'absolute', left: 16, right: 16 },
});
