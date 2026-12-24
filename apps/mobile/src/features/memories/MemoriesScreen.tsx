import React, { useState } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { describeAge, type Note } from '@myhappyjar/core';
import { Button, SketchLine, Text, colors, fontFamilies } from '@myhappyjar/ui';
import { EmptyDrawing } from '../../components/EmptyDrawing';
import { MemoryCard } from '../../components/MemoryCard';
import { ScreenHeader } from '../../components/ScreenHeader';
import { playSound } from '../../services/sound';
import { formatMonth } from '../../services/dates';
import { useMemories } from './useMemories';

type Mode = 'resurfaced' | 'archive';

interface Section {
  key: string;
  title: string;
  data: Note[];
}

export function MemoriesScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('resurfaced');
  const { todayKey, fromPastYears, openedEarly, archive } = useMemories();

  const sections: Section[] =
    mode === 'archive'
      ? archive.map((group) => ({ key: group.key, title: formatMonth(group.key), data: group.notes }))
      : [
          { key: 'past', title: 'From years before', data: fromPastYears },
          { key: 'early', title: 'Opened from this year’s jar', data: openedEarly },
        ].filter((section) => section.data.length > 0);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <SectionList
        key={mode}
        sections={sections}
        keyExtractor={(note) => String(note.id)}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            <ScreenHeader title="Memories" />
            <View style={styles.tabs} accessibilityRole="tablist">
              <ModeTab label="For today" selected={mode === 'resurfaced'} onPress={() => setMode('resurfaced')} />
              <ModeTab label="Archive" selected={mode === 'archive'} onPress={() => setMode('archive')} />
            </View>
          </>
        }
        renderSectionHeader={({ section }) => (
          <Text variant="caption" color={colors.inkMuted} style={styles.sectionTitle} accessibilityRole="header">
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <MemoryCard
              note={item}
              heading={mode === 'resurfaced' ? describeAge(item.date_key, todayKey) : undefined}
            />
          </View>
        )}
        ListEmptyComponent={
          <>
            <EmptyDrawing name="openNote" />
            <Text variant="body" color={colors.inkMuted} style={styles.empty}>
              {mode === 'archive'
                ? 'Notes you open, and every jar you finish, will be kept here by date.'
                : 'Nothing has resurfaced yet. Moments you open from your jar will gather here.'}
            </Text>
          </>
        }
        ListFooterComponent={
          mode === 'resurfaced' ? (
            <View style={styles.peek}>
              <SketchLine color={colors.paperAlt} seed={2} style={styles.peekLine} />
              <Text variant="title">Need something to hold onto?</Text>
              <Text variant="body" color={colors.inkMuted}>
                Your jar can share a few moments before the year is done.
              </Text>
              <Button
                variant="secondary"
                label="Open a little of my jar"
                onPress={() => router.push('/peek')}
                style={styles.peekButton}
              />
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

function ModeTab({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        playSound('slide');
        onPress();
      }}
      style={styles.tab}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
    >
      <Text
        style={{ fontSize: 15, fontFamily: selected ? fontFamilies.sansMedium : fontFamilies.sans }}
        color={selected ? colors.ink : colors.inkMuted}
      >
        {label}
      </Text>
      {selected && <SketchLine color={colors.ink} lineWidth={2.4} seed={label.length} style={styles.underline} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 24, paddingBottom: 32 },
  tabs: { flexDirection: 'row', gap: 20 },
  tab: { minHeight: 44, justifyContent: 'center' },
  underline: { position: 'absolute', left: -2, right: -2, bottom: 2 },
  sectionTitle: { marginTop: 22, marginBottom: 10 },
  item: { marginBottom: 12 },
  empty: { textAlign: 'center' },
  peek: { marginTop: 24, gap: 4 },
  peekLine: { marginBottom: 18 },
  peekButton: { marginTop: 12 },
});
