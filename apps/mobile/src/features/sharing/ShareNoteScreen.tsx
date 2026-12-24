import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import {
  JarRepository,
  NoteRepository,
  RevealRepository,
  toDateKey,
  type DatabaseClient,
  type Note,
} from '@myhappyjar/core';
import { Sketch, SketchSheet, Text, colors, useTheme } from '@myhappyjar/ui';
import { PhotoPrint } from '../../components/PhotoPrint';
import { stickerFor } from '../../components/stickers';
import { useDb } from '../../providers/DbProvider';
import { formatDate } from '../../services/dates';
import { FoldedNote } from '../jar';
import { CardPaper } from './CardPaper';
import { ShareScreen, type ShareChoice } from './ShareScreen';

/** A note that is still folded in the jar cannot be shared, not even through a link. */
function findOpenNote(db: DatabaseClient, id: number): Note | null {
  const note = new NoteRepository(db).getById(id);
  if (!note) return null;
  const isOpen =
    note.date_key === toDateKey(new Date()) ||
    new JarRepository(db).getById(note.jar_id)?.is_completed === 1 ||
    new RevealRepository(db).revealedIds(note.jar_id).includes(id);
  return isOpen ? note : null;
}

export function ShareNoteScreen({ noteId }: { noteId: number }) {
  const db = useDb();
  const note = useMemo(() => findOpenNote(db, noteId), [db, noteId]);
  const [withDate, setWithDate] = useState(true);
  const [withPhoto, setWithPhoto] = useState(true);
  const [photoReady, setPhotoReady] = useState(false);
  if (!note) return <Redirect href="/memories" />;

  const showPhoto = (on: boolean) => {
    setPhotoReady(false);
    setWithPhoto(on);
  };
  const choices: ShareChoice[] = [{ label: 'Show the date', value: withDate, onChange: setWithDate }];
  if (note.image_uri) choices.push({ label: 'Show the photo', value: withPhoto, onChange: showPhoto });

  return (
    <ShareScreen
      title="Share this note"
      fileName="note"
      choices={choices}
      ready={!note.image_uri || !withPhoto || photoReady}
    >
      {(width) => (
        <NoteCard
          note={note}
          width={width}
          withDate={withDate}
          withPhoto={withPhoto}
          onPhoto={() => setPhotoReady(true)}
        />
      )}
    </ShareScreen>
  );
}

interface NoteCardProps {
  note: Note;
  width: number;
  withDate: boolean;
  withPhoto: boolean;
  onPhoto: () => void;
}

function NoteCard({ note, width, withDate, withPhoto, onPhoto }: NoteCardProps) {
  const { typeScale } = useTheme();
  const sticker = note.emoji ? stickerFor(note.emoji) : undefined;
  const photo = withPhoto ? note.image_uri : null;
  // Few words are written large. A photo leaves less room for them.
  const { length } = note.text;
  const grow = ((length < 50 ? 1.5 : length < 95 ? 1.28 : 1.08) * (photo ? 0.86 : 1) * width) / 318;

  return (
    <CardPaper width={width} fill={colors.bg}>
      <View style={styles.middle}>
        <SketchSheet
          fill={colors.noteColors[note.color]}
          pencil={colors.notePencils[note.color]}
          seed={note.id}
          style={[styles.note, { minHeight: width * 0.66 }]}
        >
          {photo && (
            <PhotoPrint
              source={photo}
              accessibilityLabel="Photo from this day"
              onReady={onPhoto}
              style={styles.photo}
            />
          )}
          <Text
            variant="note"
            style={{
              fontSize: typeScale.note.fontSize * grow,
              lineHeight: typeScale.note.lineHeight * grow,
              textAlign: 'center',
            }}
          >
            {note.text}
          </Text>
          {sticker ? (
            <View style={styles.sticker}>
              <Sketch name={sticker.drawing} size={34} wash={sticker.tint} />
            </View>
          ) : (
            note.emoji && <Text style={styles.emoji}>{note.emoji}</Text>
          )}
        </SketchSheet>
        <View style={styles.folded}>
          <FoldedNote mood={note.color} size={66} />
        </View>
      </View>
      <View style={styles.words}>
        <Text variant="handwritten" style={styles.center}>
          {withDate ? formatDate(note.date_key) : 'a happy moment'}
        </Text>
      </View>
    </CardPaper>
  );
}

const styles = StyleSheet.create({
  middle: { flex: 1, justifyContent: 'center', paddingHorizontal: 16, paddingTop: 22 },
  note: {
    paddingHorizontal: 24,
    paddingVertical: 28,
    justifyContent: 'center',
    gap: 12,
    transform: [{ rotate: '-1.6deg' }],
  },
  photo: { width: '74%', marginTop: 0 },
  sticker: { alignSelf: 'center' },
  emoji: { fontSize: 28, lineHeight: 36, textAlign: 'center' },
  folded: { alignSelf: 'flex-end', marginTop: -30, marginRight: 2, transform: [{ rotate: '9deg' }] },
  words: { paddingBottom: 14, marginTop: -8 },
  center: { textAlign: 'center' },
});
