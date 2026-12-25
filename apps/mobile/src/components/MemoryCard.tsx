import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { IconButton, Press, Sketch, SketchSheet, Text, colors, fontFamilies } from '@myhappyjar/ui';
import { promptById, type Note } from '@myhappyjar/core';
import { useDb } from '../providers/DbProvider';
import { formatDate } from '../services/dates';
import { EarlierVersions } from './EarlierVersions';
import { PhotoPrint } from './PhotoPrint';
import { Settle } from './Settle';
import { stickerFor } from './stickers';
import { takeNoteOut } from './takeNoteOut';
import { VoicePlayer } from './VoicePlayer';

/** An unfolded note: the user's words on paper in the color they chose. Tapping it shows what can be done with it. */
export function MemoryCard({ note, heading }: { note: Note; heading?: string }) {
  const db = useDb();
  const router = useRouter();
  const [held, setHeld] = useState(false);
  const tags = JSON.parse(note.tags_json) as string[];
  const prompt = promptById(note.prompt_id);
  const sticker = note.emoji ? stickerFor(note.emoji) : undefined;
  const date = formatDate(note.date_key);

  return (
    <Pressable onPress={() => setHeld(!held)} accessibilityHint="Shows what you can do with this note">
      <SketchSheet
        fill={colors.noteColors[note.color]}
        pencil={colors.notePencils[note.color]}
        seed={note.id}
        style={[styles.card, { transform: [{ rotate: `${((note.id * 5) % 7) * 0.2 - 0.6}deg` }] }]}
      >
        <View style={styles.top}>
          <View style={styles.dates}>
            <Text variant="caption" style={styles.heading}>
              {heading ?? date}
            </Text>
            {heading && (
              <Text variant="caption" style={styles.faded}>
                {date}
              </Text>
            )}
          </View>
          {sticker ? (
            <Sketch name={sticker.drawing} size={34} wash={sticker.tint} />
          ) : (
            note.emoji && <Text style={styles.emoji}>{note.emoji}</Text>
          )}
        </View>

        {prompt && (
          <Text variant="caption" style={[styles.faded, styles.prompt]}>
            {prompt}
          </Text>
        )}
        <Text variant="note">{note.text}</Text>

        {note.image_uri && <PhotoPrint source={note.image_uri} accessibilityLabel="Photo from this day" />}
        {note.audio_uri && <VoicePlayer source={note.audio_uri} />}
        <View style={styles.bottom}>
          <Text variant="caption" style={[styles.faded, styles.tags]}>
            {tags.map((tag) => `#${tag}`).join('  ')}
          </Text>
          <IconButton
            icon="share"
            size={21}
            color="rgba(44,35,26,0.74)"
            onPress={() => router.push({ pathname: '/share/note/[id]', params: { id: String(note.id) } })}
            accessibilityRole="button"
            accessibilityLabel={`Share the note from ${date}`}
          />
        </View>
        <EarlierVersions noteId={note.id} />
        {held && (
          <Settle>
            <Press onPress={() => takeNoteOut(db, note)} style={styles.takeOut} accessibilityRole="button">
              <Sketch name="trash" size={22} />
              <Text variant="caption">Take it out of the jar</Text>
            </Press>
          </Settle>
        )}
      </SketchSheet>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 22,
    gap: 10,
  },
  takeOut: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  dates: { flex: 1 },
  heading: { fontFamily: fontFamilies.sansMedium },
  // Ink at reduced strength keeps 4.5:1 on every tint; the gray token does not.
  faded: { color: 'rgba(44,35,26,0.74)' },
  bottom: { flexDirection: 'row', alignItems: 'flex-end', marginTop: -14, marginBottom: -14, marginRight: -12 },
  tags: { flex: 1, paddingBottom: 13 },
  prompt: { fontFamily: fontFamilies.serifItalic, fontSize: 14, lineHeight: 20 },
  emoji: { fontSize: 24, lineHeight: 30 },
});
