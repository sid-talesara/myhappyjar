import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Text, colors, fontFamilies } from '@myhappyjar/ui';
import { promptById, type Note } from '@myhappyjar/core';
import { mediaUri } from '../services/media';
import { formatDate } from '../services/dates';
import { VoicePlayer } from './VoicePlayer';

/** An unfolded note: the user's words on paper in the color they chose. */
export function MemoryCard({ note, heading }: { note: Note; heading?: string }) {
  const tags = JSON.parse(note.tags_json) as string[];
  const prompt = promptById(note.prompt_id);
  const date = formatDate(note.date_key);

  return (
    <View style={[styles.card, { backgroundColor: colors.noteColors[note.color] }]}>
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

      {note.image_uri && <Photo source={note.image_uri} />}
      {note.audio_uri && <VoicePlayer source={note.audio_uri} />}
      {tags.length > 0 && (
        <Text variant="caption" style={styles.faded}>
          {tags.map((tag) => `#${tag}`).join('  ')}
        </Text>
      )}
    </View>
  );
}

function Photo({ source }: { source: string }) {
  const uri = mediaUri(source);
  const [ratio, setRatio] = useState(4 / 3);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    Image.getSize(
      uri,
      (width, height) => setRatio(Math.min(1.8, Math.max(0.8, width / height))),
      () => setMissing(true),
    );
  }, [uri]);

  if (missing) {
    return (
      <Text variant="caption" style={styles.faded}>
        This note’s photo is no longer on this phone.
      </Text>
    );
  }
  return <Image source={{ uri }} style={[styles.photo, { aspectRatio: ratio }]} accessibilityLabel="Photo from this day" />;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 4,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(44,35,26,0.08)',
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  dates: { flex: 1 },
  heading: { fontFamily: fontFamilies.sansMedium },
  // Ink at reduced strength keeps 4.5:1 on every tint; the gray token does not.
  faded: { color: 'rgba(44,35,26,0.74)' },
  prompt: { fontFamily: fontFamilies.serifItalic, fontSize: 14, lineHeight: 20 },
  words: { fontFamily: fontFamilies.serif, fontSize: 19, lineHeight: 29 },
  emoji: { fontSize: 24, lineHeight: 30 },
  photo: { width: '100%', borderRadius: 2 },
});
