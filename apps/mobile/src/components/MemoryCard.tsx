import React from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Sketch, SketchSheet, Text, colors, fontFamilies } from '@myhappyjar/ui';
import { useRouter } from 'expo-router';
import { promptById, type Note } from '@myhappyjar/core';
import { formatDate } from '../services/dates';
import { PhotoPrint } from './PhotoPrint';
import { stickerFor } from './stickers';
import { VoicePlayer } from './VoicePlayer';

/** An unfolded note: the user's words on paper in the color they chose. */
export function MemoryCard({ note, heading }: { note: Note; heading?: string }) {
  const router = useRouter();
  const tags = JSON.parse(note.tags_json) as string[];
  const prompt = promptById(note.prompt_id);
  const sticker = note.emoji ? stickerFor(note.emoji) : undefined;
  const date = formatDate(note.date_key);

  return (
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
          style={styles.share}
        />
      </View>
    </SketchSheet>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 22,
    gap: 10,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  dates: { flex: 1 },
  heading: { fontFamily: fontFamilies.sansMedium },
  // Ink at reduced strength keeps 4.5:1 on every tint; the gray token does not.
  faded: { color: 'rgba(44,35,26,0.74)' },
  bottom: { flexDirection: 'row', alignItems: 'flex-end', marginTop: -14, marginBottom: -14, marginRight: -12 },
  tags: { flex: 1, paddingBottom: 13 },
  share: { alignSelf: 'flex-end' },
  prompt: { fontFamily: fontFamilies.serifItalic, fontSize: 14, lineHeight: 20 },
  emoji: { fontSize: 24, lineHeight: 30 },
});
