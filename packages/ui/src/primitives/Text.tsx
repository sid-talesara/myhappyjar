import React from 'react';
import { Text as RNText, TextStyle, TextProps as RNTextProps } from 'react-native';
import { useTheme } from '../theme';

export type TextVariant = 'display' | 'title' | 'body' | 'caption' | 'handwritten' | 'note' | 'voice';

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  color?: string;
  style?: TextStyle | TextStyle[];
}

/**
 * How far text follows the phone's text size. Reading text grows most. The large handwriting stops
 * early: it is easy to read already, and shares the screen with the jar.
 */
const LARGEST: Record<TextVariant, number> = {
  display: 1.2,
  title: 1.3,
  body: 1.5,
  caption: 1.5,
  handwritten: 1.4,
  note: 1.3,
  voice: 1.15,
};

/**
 * Text primitive.
 *
 * Variants:
 * - display     Lora 500 30pt — jar title, onboarding headline
 * - title       DM Sans 500 21pt — section headers, sheet titles
 * - body        DM Sans 400 16pt — note text, descriptions (default)
 * - caption     DM Sans 400 13pt — dates, tags, metadata
 * - handwritten small handwriting, for hints
 * - note        the user's own words
 * - voice       large handwriting, for the jar's own questions and replies
 *
 * Default color: ink (warm dark brown, not pure black).
 */
export function Text({ variant = 'body', color, style, ...props }: TextProps) {
  const { typeScale, colors } = useTheme();
  const scale = typeScale[variant];

  const baseStyle: TextStyle = {
    fontFamily: scale.fontFamily,
    fontSize: scale.fontSize,
    lineHeight: scale.lineHeight,
    color: color ?? colors.ink,
  };

  return <RNText maxFontSizeMultiplier={LARGEST[variant]} style={[baseStyle, style]} {...props} />;
}
