import React, { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Press, Sketch, SketchBox, SketchSheet, Text, colors, seedFrom, type DrawingName } from '@myhappyjar/ui';
import { VoicePlayer, formatSeconds } from '../../../components/VoicePlayer';
import { MAX_SECONDS, type Attaching } from '../hooks/useAttaching';
import { StickerPicker } from './StickerPicker';
import { TagChipInput } from './TagChipInput';

interface AttachmentRowProps {
  attaching: Attaching;
  onCamera: () => void;
  hasPhoto: boolean;
  hasVoice: boolean;
  emoji: string | null;
  onEmoji: (emoji: string | null) => void;
  tags: string[];
  onTags: (tags: string[]) => void;
}

/** Everything a note can carry besides its words, in plain sight. */
export function AttachmentRow(props: AttachmentRowProps) {
  const { attaching, onCamera, hasPhoto, hasVoice, emoji, onEmoji, tags, onTags } = props;
  const [open, setOpen] = useState<'sticker' | 'tags' | null>(null);
  const typing = useTyping();
  const toggle = (what: 'sticker' | 'tags') => setOpen(open === what ? null : what);

  return (
    <View style={styles.attachments}>
      {open === 'sticker' && (
        <Animated.View entering={FadeIn.duration(180)}>
          <StickerPicker
            value={emoji}
            onChange={(next) => {
              onEmoji(next);
              if (next) setOpen(null);
            }}
          />
        </Animated.View>
      )}
      {open === 'tags' && (
        <Animated.View entering={FadeIn.duration(180)}>
          <TagChipInput value={tags} onChange={onTags} autoFocus />
        </Animated.View>
      )}
      <View style={styles.row}>
        <Thing
          drawing="camera"
          label="Photo"
          tint={colors.noteColors.ecru}
          compact={typing}
          onPress={onCamera}
          done={hasPhoto}
        />
        <Thing
          drawing="microphone"
          label="Voice"
          compact={typing}
          onPress={() => void attaching.startRecording()}
          done={hasVoice}
        />
        <Thing
          drawing="faceSmile"
          label="Sticker"
          compact={typing}
          onPress={() => toggle('sticker')}
          open={open === 'sticker'}
        />
        <Thing
          drawing="tag"
          label="Tag"
          tint={colors.noteColors.rose}
          compact={typing}
          onPress={() => toggle('tags')}
          open={open === 'tags'}
        />
      </View>
    </View>
  );
}

/** Whether the keyboard is up, and there is less room. */
function useTyping(): boolean {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return typing;
}

interface ThingProps {
  drawing: DrawingName;
  label: string;
  tint?: string;
  /** Only the drawing, without its name. */
  compact: boolean;
  /** A note holds one of these, and already has it. */
  done?: boolean;
  /** Its choices are showing. */
  open?: boolean;
  onPress: () => void;
}

function Thing({ drawing, label, tint, compact, done, open, onPress }: ThingProps) {
  const seed = seedFrom(label);
  return (
    <Press
      onPress={onPress}
      disabled={done}
      style={styles.thing}
      accessibilityRole="button"
      accessibilityLabel={`Add ${label.toLowerCase()}`}
      accessibilityState={{ disabled: done, expanded: open }}
    >
      <SketchSheet
        fill={open ? colors.accentSoft : colors.bg}
        pencil={colors.paperAlt}
        seed={seed}
        style={[styles.slip, compact && styles.slipCompact, { transform: [{ rotate: `${(seed % 3) - 1}deg` }] }]}
      >
        <View style={done && styles.faint}>
          <Sketch name={drawing} size={compact ? 26 : 30} wash={tint} />
        </View>
        {!compact && (
          <Text variant="caption" style={done ? styles.faint : undefined}>
            {label}
          </Text>
        )}
      </SketchSheet>
    </Press>
  );
}

/** Shown in place of the row while the microphone is on. */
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
  attachments: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  thing: { flex: 1 },
  slip: { minHeight: 62, alignItems: 'center', justifyContent: 'center', gap: 2 },
  slipCompact: { minHeight: 44 },
  faint: { opacity: 0.35 },
  recording: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 14,
  },
  recordingText: { flex: 1, fontSize: 15 },
  time: { fontVariant: ['tabular-nums'] },
  voice: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { paddingHorizontal: 10, paddingVertical: 5 },
});
