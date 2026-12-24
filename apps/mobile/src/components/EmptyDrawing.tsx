import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Sketch, colors, type DrawingName } from '@myhappyjar/ui';

/** The drawing on a screen that has nothing to show yet. */
export function EmptyDrawing({ name }: { name: DrawingName }) {
  return (
    <View style={styles.spot} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Sketch name={name} size={150} wash={colors.noteColors.cream} />
    </View>
  );
}

const styles = StyleSheet.create({
  spot: { alignItems: 'center', marginTop: 28, marginBottom: 20 },
});
