import type { DatabaseClient, Note } from '@myhappyjar/core';
import { removeNote } from '../services/notes';
import { showSlip } from './Slip';

/** Asks before a note is deleted for good, with its photo and recording. */
export function takeNoteOut(db: DatabaseClient, note: Note, onGone?: () => void): void {
  const [photo, voice] = [note.image_uri && 'photo', note.audio_uri && 'recording'];
  const others = [photo, voice].filter(Boolean).join(' and ');
  showSlip(
    'Take this note out?',
    others ? `It will be gone for good, with its ${others}.` : 'It will be gone for good.',
    [
      { label: 'Keep it', quiet: true },
      {
        label: 'Delete it',
        harm: true,
        onPress: () => {
          removeNote(db, note);
          onGone?.();
        },
      },
    ],
  );
}
