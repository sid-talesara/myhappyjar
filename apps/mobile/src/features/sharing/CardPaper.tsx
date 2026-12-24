import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Sketch, SketchBox, Text, colors } from '@myhappyjar/ui';

/** The page every shared picture is drawn on, signed at the bottom. */
export function CardPaper({ width, fill, children }: { width: number; fill: string; children: React.ReactNode }) {
  return (
    <View style={[styles.page, { width, minHeight: width * 1.25, backgroundColor: fill }]}>
      <SketchBox line={`${colors.ink}99`} lineWidth={1.3} radius={16} seed={8} style={styles.frame}>
        <View style={styles.inside}>{children}</View>
        <View style={styles.signed}>
          <Sketch name="jar" size={17} wash={colors.accentSoft} />
          <Text variant="caption" color={`${colors.ink}B8`}>
            My Happy Jar
          </Text>
        </View>
      </SketchBox>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 11 },
  frame: { flex: 1, paddingBottom: 12 },
  inside: { flex: 1 },
  signed: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
});
