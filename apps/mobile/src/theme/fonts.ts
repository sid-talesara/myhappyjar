/**
 * Font loading configuration for My Happy Jar.
 * Uses @expo-google-fonts packages for Lora, DM Sans and the handwritings.
 * Load via useFonts in app/_layout.tsx.
 *
 * Spec (DESIGN_PRINCIPLES.md §4):
 *   Lora       — Regular (400), Medium (500) only
 *   DM Sans    — Regular (400), Medium (500) only
 */

import { Lora_400Regular, Lora_400Regular_Italic, Lora_500Medium } from '@expo-google-fonts/lora';

import { DMSans_400Regular, DMSans_500Medium } from '@expo-google-fonts/dm-sans';

import { Caveat_500Medium } from '@expo-google-fonts/caveat';
import { HomemadeApple_400Regular } from '@expo-google-fonts/homemade-apple';
import { Kalam_400Regular } from '@expo-google-fonts/kalam';
import { NothingYouCouldDo_400Regular } from '@expo-google-fonts/nothing-you-could-do';
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand';
import { ReenieBeanie_400Regular } from '@expo-google-fonts/reenie-beanie';

export const fontMap = {
  Lora_400Regular,
  Lora_400Regular_Italic,
  Lora_500Medium,
  DMSans_400Regular,
  DMSans_500Medium,
  // The hands a user can choose between in Settings
  NothingYouCouldDo_400Regular,
  Caveat_500Medium,
  PatrickHand_400Regular,
  Kalam_400Regular,
  HomemadeApple_400Regular,
  ReenieBeanie_400Regular,
} as const;

export type FontMap = typeof fontMap;
