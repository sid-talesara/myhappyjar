import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SketchBox, Text, colors, fontFamilies } from '@myhappyjar/ui';
import { promptById, type Note } from '@myhappyjar/core';
import { formatDate } from '../services/dates';
import { PhotoPrint } from './PhotoPrint';
import { VoicePlayer } from './VoicePlayer';

/** An unfolded note: the user's words on paper in the color they chose. */
export function MemoryCard({ note, heading }: { note: Note; heading?: string }) {
  const tags = JSON.parse(note.tags_json) as string[];
  const prompt = promptById(note.prompt_id);
  const date = formatDate(note.date_key);

  return (
    <SketchBox
      fill={colors.noteColors[note.color]}
      line="rgba(44,35,26,0.22)"
      lineWidth={1.2}
      radius={5}
      seed={note.id}
      style={styles.card}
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
        {note.emoji && <Text style={styles.emoji}>{note.emoji}</Text>}
      </View>

      {prompt && (
        <Text variant="caption" style={[styles.faded, styles.prompt]}>
          {prompt}
        </Text>
      )}
      <Text style={styles.words}>{note.text}</Text>

      {note.image_uri && <PhotoPrint source={note.image_uri} accessibilityLabel="Photo from this day" />}
      {note.audio_uri && <VoicePlayer source={note.audio_uri} />}
      {tags.length > 0 && (
        <Text variant="caption" style={styles.faded}>
          {tags.map((tag) => `#${tag}`).join('  ')}
        </Text>
      )}
    </SketchBox>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 18,
    gap: 10,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  dates: { flex: 1 },
  heading: { fontFamily: fontFamilies.sansMedium },
  // Ink at reduced strength keeps 4.5:1 on every tint; the gray token does not.
  faded: { color: 'rgba(44,35,26,0.74)' },
  prompt: { fontFamily: fontFamilies.serifItalic, fontSize: 14, lineHeight: 20 },
  words: { fontFamily: fontFamilies.serif, fontSize: 19, lineHeight: 29 },
  emoji: { fontSize: 24, lineHeight: 30 },
});
