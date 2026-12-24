import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  describeAge,
  JarRepository,
  RevealRepository,
  toDateKey,
  type Note,
  type RevealReasonKey,
} from '@myhappyjar/core';
import { Button, Input, SketchSheet, Text, colors, type DrawingName } from '@myhappyjar/ui';
import { EmptyDrawing } from '../../components/EmptyDrawing';
import { MemoryCard } from '../../components/MemoryCard';
import { ScreenHeader } from '../../components/ScreenHeader';
import { notifyDataChanged } from '../../db/changes';
import { playSound } from '../../services/sound';
import { useDb } from '../../providers/DbProvider';

const REASONS: { key: RevealReasonKey; label: string; reply: string }[] = [
  { key: 'need_comfort', label: 'I need comfort', reply: 'Something to hold onto today.' },
  { key: 'life_feels_heavy', label: 'Life feels heavy', reply: 'Good days happened. Here are a few.' },
  { key: 'celebrate_progress', label: 'I want to celebrate progress', reply: 'Look how far this year has come.' },
  { key: 'want_perspective', label: 'I want perspective', reply: 'A small part of your year, for now.' },
];

/** Early opening. The user gives a reason; the jar chooses what to share. */
export function PeekScreen() {
  const db = useDb();
  const router = useRouter();
  const [reason, setReason] = useState<RevealReasonKey | null>(null);
  const [words, setWords] = useState('');
  const [opened, setOpened] = useState<Note[] | null>(null);

  const { jar, reveals, allowance, hasEligible } = useMemo(() => {
    const current = new JarRepository(db).openYear(new Date().getFullYear());
    const repo = new RevealRepository(db);
    return {
      jar: current,
      reveals: repo,
      allowance: repo.allowance(current.id),
      hasEligible: repo.hasEligible(current.id),
    };
  }, [db]);
  const remaining = Math.max(0, allowance.cap - allowance.used);

  const open = () => {
    if (!reason) return;
    playSound('unfold');
    setOpened(reveals.reveal(jar.id, reason, words.trim() || null));
    notifyDataChanged();
  };

  if (opened) {
    const todayKey = toDateKey(new Date());
    return (
      <SafeAreaView style={styles.root}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ScreenHeader
            title="From your jar"
            subtitle={REASONS.find((r) => r.key === reason)?.reply}
            dismiss="close"
            spoken
          />
          <View style={styles.cards}>
            {opened.map((note, i) => (
              <Animated.View key={note.id} entering={FadeInDown.delay(120 + i * 190).duration(420)}>
                <MemoryCard note={note} heading={describeAge(note.date_key, todayKey)} />
              </Animated.View>
            ))}
          </View>
          <Text variant="caption" color={colors.inkMuted} style={styles.footnote}>
            You can find these again in Memories.
          </Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const waiting = waitingMessage(allowance, hasEligible, jar.year);
  if (waiting) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.content}>
          <ScreenHeader title={waiting.title} subtitle={waiting.body} dismiss="close" spoken />
          <EmptyDrawing name={waiting.drawing} />
          <Button label="Back to my jar" variant="secondary" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ScreenHeader
            title="Why open your jar today?"
            subtitle="The jar will choose a few moments for you. The rest keep until the year is done."
            dismiss="close"
            spoken
          />
          <View accessibilityRole="radiogroup" style={styles.reasons}>
            {REASONS.map(({ key, label }, index) => {
              const selected = key === reason;
              return (
                <Pressable
                  key={key}
                  onPress={() => {
                    playSound('press');
                    setReason(key);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                >
                  <SketchSheet
                    fill={selected ? colors.noteColors.cream : colors.paper}
                    pencil={selected ? colors.notePencils.cream : undefined}
                    line={selected ? colors.ink : `${colors.ink}80`}
                    seed={index + 2}
                    style={styles.reason}
                  >
                    <Text variant="body">{label}</Text>
                  </SketchSheet>
                </Pressable>
              );
            })}
          </View>
          <Input
            value={words}
            onChangeText={setWords}
            placeholder="Say more, if you like"
            maxLength={200}
            multiline
            accessibilityLabel="Say more, if you like"
          />
          <Text variant="caption" color={colors.inkMuted} style={styles.footnote}>
            {remaining === 1 ? 'One more moment can' : `${remaining} more moments can`} be opened early right now.
          </Text>
          <Button size="lg" label="Open a little" onPress={open} disabled={!reason} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function waitingMessage(
  { used, cap }: { used: number; cap: number },
  hasEligible: boolean,
  year: number,
): { title: string; body: string; drawing: DrawingName } | null {
  if (cap === 0) {
    return {
      title: 'Your jar is still young.',
      body: 'Once it holds five notes, you can open a little of it.',
      drawing: 'sproutJar',
    };
  }
  if (used >= cap) {
    return {
      title: 'That’s all for now.',
      body: `You’ve opened everything your jar can share so far. A little more becomes available as it fills, and all of it on January 1, ${year + 1}.`,
      drawing: 'restingJar',
    };
  }
  if (!hasEligible) {
    return {
      title: 'Give it a few days.',
      body: 'Notes rest in the jar for a week before they can resurface.',
      drawing: 'restingJar',
    };
  }
  return null;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { paddingHorizontal: 24, paddingBottom: 32 },
  cards: { gap: 14 },
  reasons: { gap: 8, marginBottom: 14 },
  reason: {
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  footnote: { marginTop: 18, marginBottom: 14 },
});
