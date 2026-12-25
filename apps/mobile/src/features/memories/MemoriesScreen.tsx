import React, { useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { describeAge, type Note } from '@myhappyjar/core';
import { Button, SketchLine, Text, colors, fontFamilies, Press } from '@myhappyjar/ui';
import { EmptyDrawing } from '../../components/EmptyDrawing';
import { MemoryCard } from '../../components/MemoryCard';
import { Settle } from '../../components/Settle';
import { Underline } from '../../components/Underline';
import { ScreenHeader } from '../../components/ScreenHeader';
import { formatMonth } from '../../services/dates';
import { CalendarView } from '../calendar';
import { FoldedNote } from '../jar';
import { useMemories } from './useMemories';

type Mode = 'today' | 'archive' | 'calendar';

interface Section {
  key: string;
  title: string;
  data: Note[];
}

export function MemoriesScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('today');
  const { todayKey, today, openedEarly, archive } = useMemories();

  const others = openedEarly.filter((note) => note.id !== today?.note.id);
  const sections: Section[] =
    mode === 'archive'
      ? archive.map((group) => ({ key: group.key, title: formatMonth(group.key), data: group.notes }))
      : mode === 'today' && others.length > 0
        ? [{ key: 'early', title: 'Opened from this year’s jar', data: others }]
        : [];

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
            <ScreenHeader title="Memories" settings />
            <View style={styles.tabs} accessibilityRole="tablist">
              <ModeTab label="For today" selected={mode === 'today'} onPress={() => setMode('today')} />
              <ModeTab label="Archive" selected={mode === 'archive'} onPress={() => setMode('archive')} />
              <ModeTab label="Calendar" selected={mode === 'calendar'} onPress={() => setMode('calendar')} />
            </View>
            {mode === 'calendar' && (
              <Settle>
                <CalendarView />
              </Settle>
            )}
            {mode === 'today' && today && !today.opened && (
              <Press
                onPress={() => router.push('/memory')}
                style={styles.slipped}
                accessibilityRole="button"
                accessibilityHint="Opens it"
              >
                <FoldedNote mood={today.note.color} size={132} />
                <Text variant="voice">One slipped out today.</Text>
              </Press>
            )}
            {mode === 'today' && today?.opened && (
              <Settle style={styles.opened}>
                <MemoryCard note={today.note} heading={describeAge(today.note.date_key, todayKey)} />
              </Settle>
            )}
          </>
        }
        renderSectionHeader={({ section }) => (
          <Text variant="caption" color={colors.inkMuted} style={styles.sectionTitle} accessibilityRole="header">
            {section.title}
          </Text>
        )}
        renderItem={({ item, index, section }) => (
          <Settle order={section === sections[0] ? index : Infinity} style={styles.item}>
            <MemoryCard note={item} heading={mode === 'today' ? describeAge(item.date_key, todayKey) : undefined} />
          </Settle>
        )}
        ListEmptyComponent={
          mode === 'calendar' || (mode === 'today' && today) ? null : (
            <>
              <EmptyDrawing name="openNote" />
              <Settle order={2}>
                <Text variant="body" color={colors.inkMuted} style={styles.empty}>
                  {mode === 'archive'
                    ? 'Notes you open, and every jar you finish, will be kept here by date.'
                    : 'Moments you open from your jar will gather here, and now and then an old one slips out by itself.'}
                </Text>
              </Settle>
            </>
          )
        }
        ListFooterComponent={
          mode === 'today' ? (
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
    <Press onPress={onPress} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected }}>
      <Text
        style={{ fontSize: 15, fontFamily: selected ? fontFamilies.sansMedium : fontFamilies.sans }}
        color={selected ? colors.ink : colors.inkMuted}
      >
        {label}
      </Text>
      {selected && <Underline seed={label.length} style={styles.underline} />}
    </Press>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 24, paddingBottom: 32 },
  tabs: { flexDirection: 'row', gap: 20 },
  tab: { minHeight: 44, justifyContent: 'center' },
  underline: { position: 'absolute', left: -2, right: -2, bottom: 2 },
  slipped: { alignItems: 'center', gap: 6, paddingVertical: 26 },
  opened: { marginTop: 18 },
  sectionTitle: { marginTop: 22, marginBottom: 10 },
  item: { marginBottom: 12 },
  empty: { textAlign: 'center' },
  peek: { marginTop: 24, gap: 4 },
  peekLine: { marginBottom: 18 },
  peekButton: { marginTop: 12 },
});
