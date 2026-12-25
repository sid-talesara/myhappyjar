import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NoteRepository, type NoteVersion } from '@myhappyjar/core';
import { Press, Sketch, SketchSheet, Text, colors } from '@myhappyjar/ui';
import { useDataVersion } from '../db/changes';
import { useDb } from '../providers/DbProvider';
import { forgetVersion } from '../services/notes';
import { PhotoPrint } from './PhotoPrint';
import { Settle } from './Settle';
import { showSlip } from './Slip';
import { VoicePlayer } from './VoicePlayer';

const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase();

/** What a note said before it was changed, on the older papers underneath it. */
export function EarlierVersions({ noteId }: { noteId: number }) {
  const db = useDb();
  useDataVersion();
  const [open, setOpen] = useState(false);
  const versions = new NoteRepository(db).versions(noteId);
  if (versions.length === 0) return null;

  const forget = (version: NoteVersion) =>
    showSlip('Forget this version?', 'What you wrote first will be gone for good. The note stays as it is now.', [
      { label: 'Keep it', quiet: true },
      { label: 'Forget it', harm: true, onPress: () => forgetVersion(db, version) },
    ]);

  return (
    <View style={styles.root}>
      <Press
        onPress={() => setOpen(!open)}
        style={styles.toggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Text variant="caption" style={styles.label}>
          {open
            ? 'Tuck it back under'
            : versions.length === 1
              ? 'See what you wrote first'
              : `See ${versions.length} earlier versions`}
        </Text>
      </Press>
      {open &&
        versions.map((version, index) => (
          <Settle key={version.id} order={index}>
            <SketchSheet
              fill={colors.noteColors[version.color]}
              pencil={colors.notePencils[version.color]}
              seed={version.id + 7}
              style={[styles.paper, { transform: [{ rotate: index % 2 ? '-0.9deg' : '1deg' }] }]}
            >
              <View style={styles.top}>
                <Text variant="caption" style={styles.time}>
                  Earlier, {timeOf(version.written_at)}
                </Text>
                <Press
                  onPress={() => forget(version)}
                  style={styles.forget}
                  accessibilityRole="button"
                  accessibilityLabel={`Forget the version from ${timeOf(version.written_at)}`}
                >
                  <Sketch name="trash" size={20} />
                </Press>
              </View>
              <Text variant="note">{version.text}</Text>
              {version.image_uri && (
                <PhotoPrint source={version.image_uri} accessibilityLabel="Photo from the earlier version" />
              )}
              {version.audio_uri && <VoicePlayer source={version.audio_uri} />}
            </SketchSheet>
          </Settle>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  toggle: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  label: { textDecorationLine: 'underline' },
  paper: { paddingHorizontal: 18, paddingBottom: 18, marginLeft: 10 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  time: { color: 'rgba(44,35,26,0.74)' },
  forget: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -12,
  },
});
