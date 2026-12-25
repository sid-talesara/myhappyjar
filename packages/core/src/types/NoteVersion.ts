import type { NoteColor } from './Note';

/** What a note said before it was changed. */
export interface NoteVersion {
  id: number;
  note_id: number;
  text: string;
  color: NoteColor;
  emoji: string | null;
  image_uri: string | null;
  audio_uri: string | null;
  written_at: string; // ISO timestamp
  replaced_at: string; // ISO timestamp
}
