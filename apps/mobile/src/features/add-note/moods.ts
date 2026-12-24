import type { DrawingName } from '@myhappyjar/ui';
import type { NoteColorEnum } from '@myhappyjar/core';

/** Each mood is a color of paper. The keys are the colors the database stores. */
export const MOODS: Record<NoteColorEnum, { name: string; drawing: DrawingName }> = {
  cream: { name: 'Joyful', drawing: 'sun' },
  ecru: { name: 'Cozy', drawing: 'cup' },
  terracotta: { name: 'Loved', drawing: 'heart' },
  honey: { name: 'Calm', drawing: 'leaf' },
  dusk: { name: 'Hopeful', drawing: 'rainbow' },
  rose: { name: 'Dreamy', drawing: 'moon' },
};
