import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, colors } from '@myhappyjar/ui';
import { SealDrawing } from '../../onboarding/components/WaxSeal';

/** The promise the user sealed in the introduction. */
export function PrivacyPromise() {
  return (
    <View style={styles.root} accessible>
      <SealDrawing size={76} />
      <View style={styles.words}>
        <Text variant="voice">Only on this phone.</Text>
        <Text variant="caption" color={colors.inkMuted}>
          No account, no cloud and no tracking. Your notes, photos and recordings leave only when you share one or save
          a backup yourself.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 10 },
  words: { flex: 1, gap: 4 },
});
