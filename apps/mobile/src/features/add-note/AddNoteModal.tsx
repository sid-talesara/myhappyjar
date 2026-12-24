/**
 * The composer: a partial sheet over the jar. Creates today's note, or edits it until
 * local midnight. The note is written to SQLite before any animation starts.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Controller } from 'react-hook-form';
import * as ExpoHaptics from 'expo-haptics';
import { Button, Sketch, Text, colors } from '@myhappyjar/ui';
import {
  canEditNote,
  JarRepository,
  NoteRepository,
  PreferencesRepository,
  promptById,
  promptForDay,
  toDateKey,
  type NoteColorEnum,
  type PromptChoice,
} from '@myhappyjar/core';

import { useDb } from '../../providers/DbProvider';
import { notifyDataChanged } from '../../db/changes';
import { deleteMedia, deleteTemporary, persistMedia } from '../../services/media';
import { removeNote } from '../../services/notes';
import { noteLanded } from '../../services/feedback';
import { PhotoPrint } from '../../components/PhotoPrint';
import { JarRitual, type JarNote, type RitualNote } from '../jar';
import { useAddNoteForm } from './hooks/useAddNoteForm';
import { useSaveNote } from './hooks/useSaveNote';
import { photographPage } from '../../services/photograph';
import { hapticsImpact, hapticsNotification } from '../../services/haptics';
import { NoteComposer } from './components/NoteComposer';
import { MoodPicker } from './components/MoodPicker';
import { PrivacySheet } from './components/PrivacySheet';
import { StickerPicker } from './components/StickerPicker';
import { TagChipInput } from './components/TagChipInput';
import { PromptChip } from './components/PromptChip';
import { Attachments } from './components/Attachments';

const SNAP_POINTS = ['80%'];

interface AddNoteModalProps {
  onDismiss: () => void;
}

export function AddNoteModal({ onDismiss }: AddNoteModalProps) {
  const db = useDb();
  const insets = useSafeAreaInsets();

  // Read once when the sheet opens: the form must start from the saved note.
  const [{ noteRepo, existing, preferences, todayKey, jar }] = useState(() => {
    const now = new Date();
    const notes = new NoteRepository(db);
    return {
      noteRepo: notes,
      existing: notes.getByDateKey(toDateKey(now)),
      preferences: new PreferencesRepository(db).get(),
      todayKey: toDateKey(now),
      jar: new JarRepository(db).openYear(now.getFullYear()),
    };
  });
  const hapticsEnabled = Boolean(preferences?.haptics_enabled);

  const { control, handleSubmit, formState, charCount, counterColor, setValue, watch } = useAddNoteForm({
    defaultText: existing?.text,
    defaultColor: existing?.color,
    defaultEmoji: existing?.emoji,
    defaultTags: existing ? (JSON.parse(existing.tags_json) as string[]) : [],
    defaultPromptId: existing?.prompt_id,
    defaultImageUri: existing?.image_uri,
    defaultAudioUri: existing?.audio_uri,
  });
  const color = (watch('color') ?? 'cream') as NoteColorEnum;
  const text = watch('text') ?? '';
  const image = watch('image_uri');
  const promptId = watch('prompt_id') ?? null;

  const [promptDismissed, setPromptDismissed] = useState(false);
  const [recording, setRecording] = useState(false);
  const [promptChoice, setPromptChoice] = useState<Required<PromptChoice>>({ swaps: 0, gentle: false });
  const offeredPrompt = useMemo(() => promptForDay(todayKey, promptChoice), [todayKey, promptChoice]);
  const showPrompt = promptId !== null || (Boolean(preferences?.prompt_enabled) && !promptDismissed && !existing);

  const paperRef = useRef<View>(null);
  const writingFile = useRef<string | null>(null);
  const reducedMotion = useReducedMotion();
  const saveNote = useSaveNote({ repository: noteRepo, jarId: jar.id, existingNoteId: existing?.id });
  const [saving, setSaving] = useState(false);
  const [covered, setCovered] = useState(false);
  const [isFirstNote] = useState(() => noteRepo.listAll().length === 0);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const finish = () => (isFirstNote ? setShowPrivacy(true) : onDismiss());
  const [ritual, setRitual] = useState<{ note: RitualNote | null; notes: JarNote[] }>({ note: null, notes: [] });

  // Preparing the 3D scene takes a moment, so begin once the sheet has finished opening.
  const [sceneMounted, setSceneMounted] = useState(false);
  useEffect(() => {
    if (reducedMotion) return;
    const timer = setTimeout(() => setSceneMounted(true), 500);
    return () => clearTimeout(timer);
  }, [reducedMotion]);

  const requestClose = useCallback(() => {
    if (saving) return;
    if (!formState.isDirty && !recording) {
      onDismiss();
      return;
    }
    Alert.alert('Leave without saving?', 'What you wrote here will be lost.', [
      { text: 'Keep writing', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: onDismiss },
    ]);
  }, [saving, formState.isDirty, recording, onDismiss]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      requestClose();
      return true;
    });
    return () => subscription.remove();
  }, [requestClose]);

  const save = handleSubmit(async (values) => {
    if (saving || recording) return;
    if (toDateKey(new Date()) !== todayKey) {
      Alert.alert(
        'It’s past midnight',
        existing && !canEditNote(existing.date_key)
          ? 'Yesterday’s note is sealed now. Close this and start today’s.'
          : 'A new day has started. Close this and open today’s note.',
      );
      return;
    }

    let photo: string | null;
    let audio: string | null;
    try {
      photo = persistMedia(values.image_uri);
      audio = persistMedia(values.audio_uri);
    } catch {
      Alert.alert('Your photo or recording could not be saved', 'Your phone may be low on space.');
      return;
    }

    setSaving(true);
    const result = saveNote({ ...values, image_uri: photo, audio_uri: audio });
    if (result.status !== 'saved') {
      [photo, audio]
        .filter((name) => name !== existing?.image_uri && name !== existing?.audio_uri)
        .forEach(deleteMedia);
      setSaving(false);
      if (result.status === 'invalid') Alert.alert('Not quite ready', result.message);
      else Alert.alert('Your note was not saved', 'Your words are still here. Please try again.');
      return;
    }
    deleteTemporary(values.image_uri);
    deleteTemporary(values.audio_uri);
    // The database no longer refers to any file this edit replaced.
    if (existing && existing.image_uri !== photo) deleteMedia(existing.image_uri);
    if (existing && existing.audio_uri !== audio) deleteMedia(existing.audio_uri);
    new JarRepository(db).syncNoteCount(jar.id);

    if (reducedMotion) {
      noteLanded(db, noteRepo.listByJar(jar.id).length);
      notifyDataChanged();
      setCovered(true);
      finish();
      return;
    }

    // The note is safe. Everything from here on is for show.
    setSceneMounted(true);
    const [from, writing] = await Promise.all([
      new Promise<RitualNote['from']>((resolve) => {
        paperRef.current!.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
      }),
      photographPage(paperRef),
    ]);
    writingFile.current = writing?.file ?? null;
    Keyboard.dismiss();
    const notes = noteRepo.listByJar(jar.id);
    setRitual({
      note: { index: notes.findIndex((note) => note.id === result.noteId), from, writing: writing?.source ?? null },
      notes,
    });
  });

  const confirmDelete = () => {
    if (!existing) return;
    Alert.alert('Take this note out of the jar?', 'It will be gone for good.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Delete note',
        style: 'destructive',
        onPress: () => {
          removeNote(db, existing);
          onDismiss();
        },
      },
    ]);
  };

  return (
    <View style={styles.root} pointerEvents="box-none">
      {!covered && <View style={styles.scrim} />}
      <Pressable style={StyleSheet.absoluteFill} onPress={requestClose} accessibilityLabel="Close" />
      {!covered && (
        <BottomSheet
          index={0}
          snapPoints={SNAP_POINTS}
          enableDynamicSizing={false}
          onClose={requestClose}
          enablePanDownToClose={!saving && !formState.isDirty && !recording}
          enableOverDrag={false}
          backgroundStyle={styles.sheet}
          handleIndicatorStyle={styles.handle}
          keyboardBehavior="interactive"
          keyboardBlurBehavior="restore"
        >
          <View style={styles.header}>
            <Text variant="title">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </Text>
            <Pressable
              onPress={requestClose}
              style={styles.close}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Sketch name="close" />
            </Pressable>
          </View>

          <BottomSheetScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {showPrompt && (
              <PromptChip
                prompt={promptById(promptId) ?? offeredPrompt.text}
                active={promptId !== null}
                gentle={promptChoice.gentle}
                onUse={() => {
                  setValue('prompt_id', offeredPrompt.id, { shouldDirty: true });
                  void hapticsImpact(ExpoHaptics.ImpactFeedbackStyle.Light, hapticsEnabled);
                }}
                onSwap={() => setPromptChoice(({ swaps, gentle }) => ({ swaps: swaps + 1, gentle }))}
                onRoughDay={() => setPromptChoice({ swaps: 0, gentle: true })}
                onDismiss={() => {
                  if (promptId !== null) setValue('prompt_id', null, { shouldDirty: true });
                  setPromptDismissed(true);
                }}
              />
            )}

            <NoteComposer
              ref={paperRef}
              control={control}
              charCount={charCount}
              counterColor={counterColor}
              color={color}
            />
            {image && (
              <PhotoPrint
                key={image}
                source={image}
                accessibilityLabel="Attached photo"
                landing={image !== existing?.image_uri}
                onRemove={() => setValue('image_uri', null, { shouldDirty: true })}
                style={styles.photo}
              />
            )}

            <Controller
              control={control}
              name="color"
              render={({ field: { value, onChange } }) => (
                <MoodPicker value={value as NoteColorEnum} onChange={onChange} />
              )}
            />
            <Controller
              control={control}
              name="emoji"
              render={({ field: { value, onChange } }) => <StickerPicker value={value} onChange={onChange} />}
            />
            <Attachments
              image={image}
              audio={watch('audio_uri')}
              onImageChange={(uri) => setValue('image_uri', uri, { shouldDirty: true })}
              onAudioChange={(uri) => setValue('audio_uri', uri, { shouldDirty: true })}
              onRecordingChange={setRecording}
            />
            <Controller
              control={control}
              name="tags"
              render={({ field: { value, onChange } }) => <TagChipInput value={value ?? []} onChange={onChange} />}
            />

            {existing && (
              <Pressable onPress={confirmDelete} style={styles.delete} accessibilityRole="button">
                <Sketch name="trash" size={22} color={colors.inkMuted} />
                <Text variant="caption" color={colors.inkMuted}>
                  Delete note
                </Text>
              </Pressable>
            )}
          </BottomSheetScrollView>

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Button
              size="lg"
              label={existing ? 'Fold it back into the jar' : 'Fold into my jar'}
              onPress={save}
              disabled={saving || recording || text.trim().length === 0}
            />
          </View>
        </BottomSheet>
      )}

      {sceneMounted && (
        <JarRitual
          note={ritual.note}
          notes={ritual.notes}
          year={jar.year}
          owner={preferences?.owner_name ?? null}
          caption={existing ? 'Back in the jar' : `Memory ${ritual.notes.length}`}
          onCrease={() => void hapticsImpact(ExpoHaptics.ImpactFeedbackStyle.Light, hapticsEnabled)}
          onLand={() => noteLanded(db, ritual.notes.length)}
          onCovered={() => setCovered(true)}
          onSettled={() => {
            void hapticsNotification(ExpoHaptics.NotificationFeedbackType.Success, hapticsEnabled);
            notifyDataChanged();
          }}
          onDone={() => {
            deleteTemporary(writingFile.current);
            finish();
          }}
        />
      )}
      {showPrivacy && <PrivacySheet onDone={onDismiss} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(44, 35, 26, 0.28)' },
  sheet: { backgroundColor: colors.paper, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  handle: { backgroundColor: 'rgba(122,110,100,0.4)', width: 44 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 20,
    paddingRight: 10,
    paddingBottom: 6,
  },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 20, paddingBottom: 16, gap: 14 },
  // Overlaps the page, as if laid on its lower edge.
  photo: { width: '46%', marginTop: -26, marginBottom: 6 },
  delete: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' },
  footer: { paddingHorizontal: 20, paddingTop: 10 },
});
