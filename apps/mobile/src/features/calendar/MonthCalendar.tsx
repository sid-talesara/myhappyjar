import React, { useMemo } from 'react';
import { View, StyleSheet, Text as RNText } from 'react-native';
import { SketchBox, fontFamilies, useTheme, colors as palette } from '@myhappyjar/ui';
import { generateMonthGrid, dateToKey } from './monthGrid';
import type { NoteColor } from '@myhappyjar/core';

/** The color of the note on each day that has one. */
type DateKeyColorMap = Record<string, NoteColor>;

const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Map NoteColor to hex using the design token palette */
const NOTE_COLOR_HEX: Record<NoteColor, string> = {
  cream: palette.noteColors.cream,
  ecru: palette.noteColors.ecru,
  terracotta: palette.noteColors.terracotta,
  honey: palette.noteColors.honey,
  dusk: palette.noteColors.dusk,
  rose: palette.noteColors.rose,
};

interface MonthCalendarProps {
  year: number;
  /** 1-indexed month */
  month: number;
  /** date_key → NoteColor for the displayed month */
  dateKeyColorMap: DateKeyColorMap;
  /** Today's date_key for highlighting */
  todayKey: string;
}

/** A month laid out as scraps of paper: one in its note's color for each day written. */
export function MonthCalendar({ year, month, dateKeyColorMap, todayKey }: MonthCalendarProps) {
  const { colors } = useTheme();

  const grid = useMemo(() => generateMonthGrid(year, month), [year, month]);
  const monthName = MONTH_NAMES[month - 1];

  return (
    <View style={styles.container}>
      {/* Day-of-week header */}
      <View style={styles.headerRow}>
        {DAY_LABELS.map((label, i) => (
          <View key={i} style={styles.cell}>
            <RNText style={[styles.dayLabel, { color: colors.inkMuted }]}>{label}</RNText>
          </View>
        ))}
      </View>

      {/* A sixth week that belongs entirely to the next month is left out. */}
      {grid
        .filter((week) => week.some((date) => date.getMonth() + 1 === month))
        .map((week, rowIdx) => (
          <View key={rowIdx} style={styles.row}>
            {week.map((date, colIdx) => {
              const key = dateToKey(date);
              const isCurrentMonth = date.getMonth() + 1 === month && date.getFullYear() === year;
              const hasNote = Boolean(dateKeyColorMap[key]);
              const isToday = key === todayKey;
              const noteColor = hasNote ? NOTE_COLOR_HEX[dateKeyColorMap[key]] : null;
              const dayNum = date.getDate();

              if (!isCurrentMonth) return <View key={colIdx} style={styles.cell} />;
              const a11yLabel = `${monthName} ${dayNum} ${year}, ${hasNote ? 'filled' : 'empty'}`;

              return (
                <View
                  key={colIdx}
                  style={styles.cell}
                  accessible
                  accessibilityLabel={a11yLabel}
                  accessibilityRole="text"
                >
                  <SketchBox
                    fill={noteColor ?? undefined}
                    pencil={hasNote ? palette.notePencils[dateKeyColorMap[key]] : undefined}
                    line={isToday ? colors.ink : undefined}
                    radius={5}
                    seed={dayNum}
                    style={[styles.scrap, hasNote && { transform: [{ rotate: `${((dayNum * 7) % 9) - 4}deg` }] }]}
                  >
                    <RNText style={[styles.day, { color: hasNote || isToday ? colors.ink : colors.inkMuted }]}>
                      {dayNum}
                    </RNText>
                  </SketchBox>
                </View>
              );
            })}
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
  },
  headerRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  cell: {
    flex: 1,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    letterSpacing: 1,
  },
  scrap: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  day: { fontFamily: fontFamilies.sans, fontSize: 13, fontVariant: ['tabular-nums'] },
});
