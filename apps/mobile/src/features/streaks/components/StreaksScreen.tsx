import React from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SketchLine, Text, useTheme } from '@myhappyjar/ui';
import { useRouter } from 'expo-router';
import { StreakHeader } from './StreakHeader';
import { MonthNavigator } from './MonthNavigator';
import { MonthCalendar } from './MonthCalendar';
import { useStreaks } from '../hooks/useStreaks';
import { dateToKey } from '../lib/monthGrid';

/** Days in a row, and a month of notes in the colors they were written on. Never scolds. */
export function StreaksScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { current, longest, dateKeyColorMap, month, setMonth } = useStreaks();

  const todayKey = dateToKey(new Date());
  const hasAnyNotes = longest > 0;

  // Earliest month allowed = current month — we don't limit prev in MVP,
  // but we do prevent going beyond the current month
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;
  const isNextMonthDisabled = month.year > currentYear || (month.year === currentYear && month.month >= currentMonth);

  function handlePrev() {
    let { year, month: m } = month;
    m -= 1;
    if (m < 1) {
      m = 12;
      year -= 1;
    }
    setMonth(year, m);
  }

  function handleNext() {
    if (isNextMonthDisabled) return;
    let { year, month: m } = month;
    m += 1;
    if (m > 12) {
      m = 1;
      year += 1;
    }
    setMonth(year, m);
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <StreakHeader current={current} longest={longest} />

        <SketchLine color={colors.paperAlt} seed={5} style={styles.divider} />

        <View style={styles.section}>
          <MonthNavigator
            year={month.year}
            month={month.month}
            onPrev={handlePrev}
            onNext={handleNext}
            disableNext={isNextMonthDisabled}
          />
        </View>

        <View style={styles.section}>
          <MonthCalendar year={month.year} month={month.month} dateKeyColorMap={dateKeyColorMap} todayKey={todayKey} />
        </View>

        {current > 0 ? (
          <View style={styles.closing}>
            <Text
              variant="handwritten"
              style={[styles.closingText, { color: colors.inkMuted, fontSize: 18 }]}
              accessibilityRole="text"
            >
              Small moments, adding up.
            </Text>
          </View>
        ) : !hasAnyNotes ? (
          // Empty state: tappable prompt
          <View style={styles.closing}>
            <TouchableOpacity
              onPress={() => router.push('/add-note')}
              accessibilityRole="button"
              accessibilityLabel="Add today’s note"
            >
              <Text variant="handwritten" style={[styles.closingText, { color: colors.inkMuted, fontSize: 18 }]}>
                Drop the first one in.
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingBottom: 48,
  },
  divider: {
    marginHorizontal: 24,
  },
  section: {
    marginTop: 10,
  },
  closing: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 8,
    paddingHorizontal: 24,
  },
  closingText: {
    textAlign: 'center',
  },
});
