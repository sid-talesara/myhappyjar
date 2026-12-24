import type { Note, NoteColor } from '../types/Note';
import type { RevealReasonKey } from '../types/RestrictedReveal';

/** The moods that answer each need. A mood is stored as the color of its paper. */
const MOODS: Partial<Record<RevealReasonKey, NoteColor[]>> = {
  // Loved and cozy
  need_comfort: ['terracotta', 'ecru'],
  // Calm and hopeful
  life_feels_heavy: ['honey', 'dusk'],
  // Joyful and hopeful
  celebrate_progress: ['cream', 'dusk'],
};

/** Whether a note suits the reason the jar was opened for. Any note does when none was given. */
export function suits(reason: RevealReasonKey, note: Note, among: Note[]): boolean {
  if (reason === 'want_perspective') {
    // From further back: the older third of what could come out.
    const olderThanThis = among.filter(({ date_key }) => date_key < note.date_key).length;
    return olderThanThis < Math.max(3, among.length / 3);
  }
  return MOODS[reason]?.includes(note.color) ?? true;
}
