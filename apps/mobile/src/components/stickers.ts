import type { DrawingName } from '@myhappyjar/ui';

/**
 * Small drawings to put on a note. The database keeps each one as an emoji, so a backup
 * stays readable outside the app.
 */
const YELLOW = '#F6D365';
const GREEN = '#A9CFA0';
const BLUE = '#A9CBE8';
const CLAY = '#E2A47E';
const SKIN = '#EDBE98';

export const STICKERS: { emoji: string; name: string; drawing: DrawingName; tint: string }[] = [
  { emoji: '😊', name: 'Happy', drawing: 'faceSmile', tint: YELLOW },
  { emoji: '🥰', name: 'Full of love', drawing: 'faceLoved', tint: YELLOW },
  { emoji: '😂', name: 'Laughing', drawing: 'faceLaugh', tint: YELLOW },
  { emoji: '🥹', name: 'Moved to tears', drawing: 'faceTeary', tint: YELLOW },
  { emoji: '😌', name: 'At peace', drawing: 'faceCalm', tint: YELLOW },
  { emoji: '🎉', name: 'Celebration', drawing: 'party', tint: YELLOW },
  { emoji: '🌞', name: 'Sunshine', drawing: 'sun', tint: YELLOW },
  { emoji: '🌧️', name: 'Rain', drawing: 'rain', tint: BLUE },
  { emoji: '🌻', name: 'Flower', drawing: 'flower', tint: YELLOW },
  { emoji: '🍃', name: 'Leaf', drawing: 'leaf', tint: GREEN },
  { emoji: '☕', name: 'Coffee', drawing: 'cup', tint: CLAY },
  { emoji: '🍜', name: 'Food', drawing: 'bowl', tint: CLAY },
  { emoji: '🎵', name: 'Music', drawing: 'music', tint: BLUE },
  { emoji: '📚', name: 'Book', drawing: 'book', tint: GREEN },
  { emoji: '🏡', name: 'Home', drawing: 'house', tint: CLAY },
  { emoji: '🐾', name: 'Paw print', drawing: 'paw', tint: CLAY },
  { emoji: '✈️', name: 'Travel', drawing: 'plane', tint: BLUE },
  { emoji: '💪', name: 'Strong', drawing: 'strong', tint: SKIN },
  { emoji: '🫶', name: 'Grateful', drawing: 'grateful', tint: SKIN },
  { emoji: '✨', name: 'Sparkle', drawing: 'sparkle', tint: YELLOW },
];

export const stickerFor = (emoji: string) => STICKERS.find((sticker) => sticker.emoji === emoji);
