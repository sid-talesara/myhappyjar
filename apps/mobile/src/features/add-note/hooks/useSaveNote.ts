/** Validates the form and writes the note to SQLite. Nothing animates until this has succeeded. */
import { useCallback } from 'react';
import { noteSchema, toDateKey, type NoteRepository, type NoteSchemaInput } from '@myhappyjar/core';

export type SaveResult =
  | { status: 'saved'; noteId: number }
  | { status: 'invalid'; message: string }
  | { status: 'failed' };

interface UseSaveNoteOptions {
  repository: NoteRepository;
  jarId: number;
  /** Given when editing today's note rather than creating it. */
  existingNoteId?: number;
}

export function useSaveNote({ repository, jarId, existingNoteId }: UseSaveNoteOptions) {
  return useCallback(
    (values: NoteSchemaInput): SaveResult => {
      const parsed = noteSchema.safeParse(values);
      if (!parsed.success) {
        return { status: 'invalid', message: parsed.error.errors[0]?.message ?? 'Please check your note.' };
      }
      const { text, color, emoji, tags, prompt_id, image_uri, audio_uri } = parsed.data;
      const note = {
        text,
        color,
        emoji: emoji ?? null,
        tags: tags ?? [],
        prompt_id: prompt_id ?? null,
        image_uri: image_uri ?? null,
        audio_uri: audio_uri ?? null,
      };
      try {
        const saved =
          existingNoteId === undefined
            ? repository.create({ jar_id: jarId, date_key: toDateKey(new Date()), ...note })
            : repository.update(existingNoteId, note);
        return { status: 'saved', noteId: saved.id };
      } catch (error) {
        console.warn('Saving the note failed', error);
        return { status: 'failed' };
      }
    },
    [repository, jarId, existingNoteId],
  );
}
