import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NoteRepository, toDateKey, type NoteColor } from '@myhappyjar/core';
import { Text, colors } from '@myhappyjar/ui';
import { useDataVersion } from '../../db/changes';
import { Settle } from '../../components/Settle';
import { useDb } from '../../providers/DbProvider';
import { MonthCalendar } from './MonthCalendar';
import { MonthNavigator } from './MonthNavigator';

/** A month of notes in the colors they were written on. Days without one are simply blank. */
export function CalendarView() {
  const db = useDb();
  const version = useDataVersion();
  const todayKey = toDateKey(new Date());
  const [month, setMonth] = useState(() => todayKey.slice(0, 7));
  const byDay = useMemo(
    () =>
      Object.fromEntries(new NoteRepository(db).listAll().map(({ date_key, color }) => [date_key, color as NoteColor])),
    [db, version],
  );
  const ofMonth = useMemo(
    () => Object.fromEntries(Object.entries(byDay).filter(([day]) => day.startsWith(month))),
    [byDay, month],
  );
  const count = Object.keys(ofMonth).length;

  const [year, number] = month.split('-').map(Number);
  const turn = (by: number) => setMonth(toDateKey(new Date(year, number - 1 + by, 1)).slice(0, 7));

  return (
    <View>
      <MonthNavigator
        year={year}
        month={number}
        onPrev={() => turn(-1)}
        onNext={() => turn(1)}
        disableNext={month >= todayKey.slice(0, 7)}
      />
      <Settle key={month}>
        <MonthCalendar year={year} month={number} dateKeyColorMap={ofMonth} todayKey={todayKey} />
        <Text variant="handwritten" color={colors.inkMuted} style={styles.count}>
          {count === 0
            ? 'Nothing written here yet.'
            : `${count} ${count === 1 ? 'good thing' : 'good things'} this month.`}
        </Text>
      </Settle>
    </View>
  );
}

const styles = StyleSheet.create({ count: { textAlign: 'center', fontSize: 18, lineHeight: 28, marginTop: 16 } });
