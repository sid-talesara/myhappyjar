import React, { useMemo } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect } from 'expo-router';
import { calcStreak, groupByMonth, JarRepository, NoteRepository } from '@myhappyjar/core';
import { Text, colors } from '@myhappyjar/ui';
import { MemoryCard } from '../../components/MemoryCard';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useDataVersion } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { formatMonth } from '../../services/dates';
import { JarStill } from '../jar';

/** A finished year, open to read from January to December. */
export function YearScreen({ jarId }: { jarId: number }) {
  const db = useDb();
  const version = useDataVersion();
  const { jar, notes, sections, longest } = useMemo(() => {
    const items = new NoteRepository(db).listByJar(jarId);
    return {
      jar: new JarRepository(db).getById(jarId),
      notes: items,
      longest: calcStreak(items.map((note) => note.date_key)).longestStreak,
      sections: groupByMonth(items)
        .reverse()
        .map((group) => ({ key: group.key, title: formatMonth(group.key), data: [...group.notes].reverse() })),
    };
  }, [db, jarId, version]);

  // A link to a jar that is still filling must not bypass early opening.
  if (!jar || !jar.is_completed) return <Redirect href="/shelf" />;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <SectionList
        sections={sections}
        keyExtractor={(note) => String(note.id)}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.hero}>
            <View style={styles.heroText}>
              <ScreenHeader
                title={String(jar.year)}
                subtitle={`${notes.length} ${notes.length === 1 ? 'moment' : 'moments'} kept`}
                dismiss="back"
              />
              {longest > 1 && (
                <Text variant="caption" color={colors.inkMuted}>
                  Longest run: {longest} days
                </Text>
              )}
            </View>
            <JarStill count={notes.length} height={150} />
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Text variant="title" style={styles.month} accessibilityRole="header">
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <MemoryCard note={item}  />
          </View>
        )}
        ListEmptyComponent={
          <Text variant="body" color={colors.inkMuted}>
            No notes went into this jar.
          </Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 24, paddingBottom: 48 },
  hero: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingBottom: 8 },
  heroText: { flex: 1 },
  month: { marginTop: 24, marginBottom: 12 },
  item: { marginBottom: 12 },
});
