import {
  JarRepository,
  NoteRepository,
  type DatabaseClient,
  type Note,
  type NoteVersion,
} from '@myhappyjar/core';
import { notifyDataChanged } from '../db/changes';
import { deleteMedia } from './media';

/** Deletes files that a change left behind, unless a note or an earlier version still shows them. */
export function deleteUnusedMedia(notes: NoteRepository, names: (string | null)[]): void {
  for (const name of new Set(names)) {
    if (name && !notes.usesMedia(name)) deleteMedia(name);
  }
}

const filesOf = (item: Note | NoteVersion) => [item.image_uri, item.audio_uri];

/** Deletes a note with everything it said before, its photos and recordings, and tells open screens. */
export function removeNote(db: DatabaseClient, note: Note): void {
  const notes = new NoteRepository(db);
  const files = [note, ...notes.versions(note.id)].flatMap(filesOf);
  notes.delete(note.id);
  new JarRepository(db).syncNoteCount(note.jar_id);
  deleteUnusedMedia(notes, files);
  notifyDataChanged();
}

/** Deletes one thing a note said before. The note itself stays as it is. */
export function forgetVersion(db: DatabaseClient, version: NoteVersion): void {
  const notes = new NoteRepository(db);
  notes.deleteVersion(version.id);
  deleteUnusedMedia(notes, filesOf(version));
  notifyDataChanged();
}
