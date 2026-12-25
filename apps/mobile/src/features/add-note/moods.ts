import type { NoteColorEnum } from '@myhappyjar/core';

/** Each mood is a color of paper, and the shape it folds into. The keys are the colors the database stores. */
export const MOODS: Record<NoteColorEnum, { name: string }> = {
  cream: { name: 'Joyful' },
  ecru: { name: 'Cozy' },
  terracotta: { name: 'Loved' },
  honey: { name: 'Calm' },
  dusk: { name: 'Hopeful' },
  rose: { name: 'Dreamy' },
};
