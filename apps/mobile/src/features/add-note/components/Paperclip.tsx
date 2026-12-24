import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Sketch, SketchBox, Text, colors, seedFrom, type DrawingName } from '@myhappyjar/ui';
import { VoicePlayer, formatSeconds } from '../../../components/VoicePlayer';
import { MAX_SECONDS, type Attaching } from '../hooks/useAttaching';
import { StickerPicker } from './StickerPicker';
import { TagChipInput } from './TagChipInput';

interface PaperclipTrayProps {
  attaching: Attaching;
  hasPhoto: boolean;
  hasVoice: boolean;
  emoji: string | null;
  onEmoji: (emoji: string | null) => void;
  tags: string[];
  onTags: (tags: string[]) => void;
  onDone: () => void;
}

/** Everything a note can carry besides its words, out of sight until the paperclip is tapped. */
export function PaperclipTray(props: PaperclipTrayProps) {
  const { attaching, hasPhoto, hasVoice, emoji, onEmoji, tags, onTags, onDone } = props;
  const [open, setOpen] = useState<'sticker' | 'tags' | null>(null);

  if (open === 'sticker') {
    return (
      <Animated.View entering={FadeIn.duration(180)}>
        <StickerPicker
          value={emoji}
          onChange={(next) => {
            onEmoji(next);
            if (next) onDone();
          }}
        />
      </Animated.View>
    );
  }
  if (open === 'tags') {
    return (
      <Animated.View entering={FadeIn.duration(180)}>
        <TagChipInput value={tags} onChange={onTags} autoFocus />
      </Animated.View>
    );
  }
  const take = (action: () => Promise<boolean>) => async () => {
    if (await action()) onDone();
  };
  return (
    <Animated.View entering={FadeInDown.duration(220)} style={styles.tray}>
      <Thing drawing="photo" label="Photo" onPress={take(() => attaching.pickImage('library'))} done={hasPhoto} />
      <Thing drawing="camera" label="Camera" onPress={take(() => attaching.pickImage('camera'))} done={hasPhoto} />
      <Thing drawing="microphone" label="Voice" onPress={take(attaching.startRecording)} done={hasVoice} />
      <Thing drawing="faceSmile" label="Sticker" onPress={() => setOpen('sticker')} />
      <Thing drawing="tag" label="Tag" onPress={() => setOpen('tags')} />
    </Animated.View>
  );
}

interface ThingProps {
  drawing: DrawingName;
  label: string;
  /** A note holds one of these, and already has it. */
  done?: boolean;
  onPress: () => void;
}

function Thing({ drawing, label, done, onPress }: ThingProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={done}
      style={({ pressed }) => [styles.thing, (pressed || done) && styles.faint]}
      accessibilityRole="button"
      accessibilityLabel={`Add ${label.toLowerCase()}`}
      accessibilityState={{ disabled: done }}
    >
      <Sketch name={drawing} size={30} />
      <Text variant="caption">{label}</Text>
    </Pressable>
  );
}

/** Shown in place of the tray while the microphone is on. */
export function RecordingStrip({ attaching }: { attaching: Attaching }) {
  return (
    <Pressable onPress={attaching.stopRecording} accessibilityRole="button" accessibilityLabel="Stop recording">
      <SketchBox fill={colors.bg} line={colors.accentWarm} radius={8} seed={2} style={styles.recording}>
        <Sketch name="stop" size={24} color={colors.accentWarm} />
        <Text variant="body" style={styles.recordingText}>
          Recording. Tap to stop.
        </Text>
        <Text variant="caption" style={styles.time}>
          {formatSeconds(attaching.seconds)} of {formatSeconds(MAX_SECONDS)}
        </Text>
      </SketchBox>
    </Pressable>
  );
}

/** The recording clipped to this note. */
export function ClippedVoice({ audio, onRemove }: { audio: string; onRemove: () => void }) {
  return (
    <SketchBox fill={colors.bg} radius={8} seed={2} style={styles.voice}>
      <VoicePlayer key={audio} source={audio} />
      <Pressable
        onPress={onRemove}
        style={styles.remove}
        accessibilityRole="button"
        accessibilityLabel="Remove recording"
      >
        <Sketch name="close" size={18} />
      </Pressable>
    </SketchBox>
  );
}

/** The tags on this note. Tapping one takes it off. */
export function TagRow({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  return (
    <View style={styles.tags}>
      {tags.map((tag) => (
        <Pressable
          key={tag}
          onPress={() => onChange(tags.filter((other) => other !== tag))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Remove tag ${tag}`}
        >
          <SketchBox fill={colors.paperAlt} radius={5} seed={seedFrom(tag)} style={styles.tag}>
            <Text variant="caption">#{tag}</Text>
          </SketchBox>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tray: { flexDirection: 'row' },
  thing: { flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center', gap: 3 },
  faint: { opacity: 0.35 },
  recording: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 14 },
  recordingText: { flex: 1, fontSize: 15 },
  time: { fontVariant: ['tabular-nums'] },
  voice: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { paddingHorizontal: 10, paddingVertical: 5 },
});
