import { JarRepository, NoteRepository, type DatabaseClient, type Note } from '@myhappyjar/core';
import { notifyDataChanged } from '../db/changes';
import { deleteMedia } from './media';

/** Deletes a note with its photo and recording, and tells open screens. */
export function removeNote(db: DatabaseClient, note: Note): void {
  new NoteRepository(db).delete(note.id);
  new JarRepository(db).syncNoteCount(note.jar_id);
  deleteMedia(note.image_uri);
  deleteMedia(note.audio_uri);
  notifyDataChanged();
}
