import React, { forwardRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NoteColorEnum } from '@myhappyjar/core';
import { SketchLine, SketchSheet, Text, colors } from '@myhappyjar/ui';

export const LINE_HEIGHT = 30;
export const LINES = 5;

/** The room a page's words have around them. */
export const pageStyle = { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 } as const;
export const PAGE_HEIGHT = pageStyle.paddingTop + LINES * LINE_HEIGHT + pageStyle.paddingBottom;

/** Colored pencil and ruled lines, filling a page. */
export function RuledPaper({ color }: { color: NoteColorEnum }) {
  return (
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
  );
}

/** A written page, exactly as it looked when it was folded. */
export const NotePage = forwardRef<View, { text: string; color: NoteColorEnum }>(function NotePage(
  { text, color },
  ref,
) {
  return (
    <View ref={ref} collapsable={false} style={[pageStyle, styles.page, { backgroundColor: colors.noteColors[color] }]}>
      <RuledPaper color={color} />
      <Text variant="note" color={colors.ink} style={{ lineHeight: LINE_HEIGHT }}>
        {text}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  page: { minHeight: PAGE_HEIGHT },
  rule: { position: 'absolute', left: 16, right: 16 },
});
