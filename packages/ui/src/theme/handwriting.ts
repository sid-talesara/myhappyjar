import { tokens, type Tokens } from '../tokens';

export interface Handwriting {
  key: string;
  name: string;
  /** Must match a key in apps/mobile/src/theme/fonts.ts. */
  fontFamily: string;
  /** Hands differ a lot in how large they write at the same size. */
  scale: number;
}

/** The hands a user can choose between. The first is the usual one. */
export const HANDWRITINGS: readonly Handwriting[] = [
  { key: 'quick', name: 'Quick', fontFamily: 'NothingYouCouldDo_400Regular', scale: 1 },
  { key: 'flowing', name: 'Flowing', fontFamily: 'Caveat_500Medium', scale: 1.24 },
  { key: 'neat', name: 'Neat', fontFamily: 'PatrickHand_400Regular', scale: 1.08 },
  { key: 'marker', name: 'Marker', fontFamily: 'Kalam_400Regular', scale: 0.98 },
  { key: 'letter', name: 'Old letter', fontFamily: 'HomemadeApple_400Regular', scale: 0.84 },
  { key: 'scribble', name: 'Scribble', fontFamily: 'ReenieBeanie_400Regular', scale: 1.42 },
  { key: 'printed', name: 'Printed', fontFamily: 'DMSans_400Regular', scale: 0.9 },
];

export const handwritingFor = (key: string | null | undefined): Handwriting =>
  HANDWRITINGS.find((hand) => hand.key === key) ?? HANDWRITINGS[0];

/** The app's tokens with every handwritten style in the chosen hand. Line heights stay, so layouts do too. */
export function withHandwriting(key: string | null | undefined): Tokens {
  const { fontFamily, scale } = handwritingFor(key);
  const inHand = <T extends { fontSize: number }>(style: T) => ({
    ...style,
    fontFamily,
    fontSize: Math.round(style.fontSize * scale * 2) / 2,
  });
  const { handwritten, note, voice } = tokens.typeScale;
  return {
    ...tokens,
    fontFamilies: { ...tokens.fontFamilies, handwritten: fontFamily },
    typeScale: { ...tokens.typeScale, handwritten: inHand(handwritten), note: inHand(note), voice: inHand(voice) },
  } as unknown as Tokens;
}
