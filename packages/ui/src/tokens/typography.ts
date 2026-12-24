/**
 * My Happy Jar — Typography Tokens
 * Source: DESIGN_PRINCIPLES.md §4 Typography
 *
 * Fonts are NOT bundled here — mobile app loads via expo-font.
 * These names must match the keys in apps/mobile/src/theme/fonts.ts. Each weight is
 * its own family, so never set fontWeight or fontStyle alongside them: iOS and
 * Android fall back to the system font when they cannot match the combination.
 *
 * Two printed typefaces, and one handwriting. Handwriting is for what a person wrote and
 * for the jar speaking to them. Labels, buttons and settings stay in print.
 */

export const fontFamilies = {
  serif: 'Lora_400Regular',
  serifItalic: 'Lora_400Regular_Italic',
  serifMedium: 'Lora_500Medium',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  handwritten: 'NothingYouCouldDo_400Regular',
} as const;

/**
 * Type scale derived from DESIGN_PRINCIPLES.md §4 Type Hierarchy.
 * fontSize is the midpoint of each range.
 */
export const typeScale = {
  display: {
    fontFamily: fontFamilies.serifMedium,
    fontSize: 30, // 28–32pt range, midpoint 30
    lineHeight: 38,
  },
  title: {
    fontFamily: fontFamilies.sansMedium,
    fontSize: 21, // 20–22pt range, midpoint 21
    lineHeight: 28,
  },
  body: {
    fontFamily: fontFamilies.sans,
    fontSize: 16,
    lineHeight: 24,
  },
  caption: {
    fontFamily: fontFamilies.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  handwritten: {
    fontFamily: fontFamilies.handwritten,
    fontSize: 15,
    lineHeight: 24,
  },
  // What the user wrote
  note: {
    fontFamily: fontFamilies.handwritten,
    fontSize: 19,
    lineHeight: 30,
  },
  // The jar's own questions and replies
  voice: {
    fontFamily: fontFamilies.handwritten,
    fontSize: 28,
    lineHeight: 42,
  },
} as const;

export type FontFamilies = typeof fontFamilies;
export type TypeScale = typeof typeScale;
