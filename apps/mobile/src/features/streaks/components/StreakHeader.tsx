import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, colors, fontFamilies } from '@myhappyjar/ui';

interface StreakHeaderProps {
  current: number;
  longest: number;
}

/** The streak in big handwriting, or an invitation when there is none. */
export function StreakHeader({ current, longest }: StreakHeaderProps) {

  if (current === 0) {
    return (
      <View style={styles.container}>
        <Text variant="voice" accessibilityRole="header">
          {longest === 0 ? 'Your first moment\nis the start.' : 'A new run starts\nwith one note.'}
        </Text>
        {longest > 0 && <Longest days={longest} />}
      </View>
    );
  }
  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel={`${current} ${current === 1 ? 'day' : 'days'} in a row. Longest: ${longest}.`}
    >
      <View style={styles.row}>
        <Text style={styles.number}>{current}</Text>
        <Text variant="voice">{current === 1 ? 'day' : 'days in a row'}</Text>
      </View>
      <Longest days={longest} />
    </View>
  );
}

function Longest({ days }: { days: number }) {
  return (
    <Text variant="caption" color={colors.inkMuted}>
      Longest: {days} {days === 1 ? 'day' : 'days'}
    </Text>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 14,
    minHeight: 128,
    justifyContent: 'flex-end',
    gap: 2,
  },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 14 },
  number: { fontFamily: fontFamilies.handwritten, fontSize: 58, lineHeight: 84 },
});
