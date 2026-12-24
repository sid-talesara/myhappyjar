import { renderHook } from '@testing-library/react-native';
import type { NoteRepository, NoteSchemaInput } from '@myhappyjar/core';
import { useSaveNote } from './useSaveNote';

const values: NoteSchemaInput = {
  text: 'Today was a good day.',
  color: 'cream',
  emoji: null,
  tags: [],
  prompt_id: null,
  image_uri: null,
  audio_uri: null,
};

function setup(existingNoteId?: number) {
  const repository = {
    create: jest.fn().mockReturnValue({ id: 42 }),
    update: jest.fn().mockReturnValue({ id: 7 }),
  };
  const { result } = renderHook(() =>
    useSaveNote({ repository: repository as unknown as NoteRepository, jarId: 1, existingNoteId }),
  );
  return { repository, save: result.current };
}

describe('useSaveNote', () => {
  it('creates a new note in the current jar', () => {
    const { repository, save } = setup();
    expect(save(values)).toEqual({ status: 'saved', noteId: 42 });
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ jar_id: 1, text: values.text }));
  });

  it('updates today’s note when one exists', () => {
    const { repository, save } = setup(7);
    expect(save(values)).toEqual({ status: 'saved', noteId: 7 });
    expect(repository.update).toHaveBeenCalledWith(7, expect.objectContaining({ text: values.text }));
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('rejects an empty note without touching the database', () => {
    const { repository, save } = setup();
    expect(save({ ...values, text: '' }).status).toBe('invalid');
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('reports a database failure instead of throwing', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { repository, save } = setup();
    repository.create.mockImplementation(() => {
      throw new Error('disk full');
    });
    expect(save(values)).toEqual({ status: 'failed' });
    warn.mockRestore();
  });
});
