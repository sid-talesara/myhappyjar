import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { HANDWRITINGS, SketchSheet, Text, colors, handwritingFor, seedFrom } from '@myhappyjar/ui';
import { playWriting } from '../../../services/sound';

const PAPERS = Object.values(colors.noteColors);
const PENCILS = Object.values(colors.notePencils);
const SAMPLE = 20;

interface HandwritingPickerProps {
  value: string | null | undefined;
  onChange: (key: string) => void;
}

/** Scraps of paper, each with the same word in a different hand. */
export function HandwritingPicker({ value, onChange }: HandwritingPickerProps) {
  const chosen = handwritingFor(value).key;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={styles.scraps}
      accessibilityRole="radiogroup"
      accessibilityLabel="Handwriting"
    >
      {HANDWRITINGS.map(({ key, name, fontFamily, scale }, index) => {
        const selected = key === chosen;
        return (
          <Pressable
            key={key}
            onPress={() => {
              playWriting();
              onChange(key);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={name}
            style={styles.choice}
          >
            <View style={{ transform: [{ rotate: `${selected ? 0 : index % 2 ? 1.6 : -1.8}deg` }] }}>
              <SketchSheet
                fill={PAPERS[index % PAPERS.length]}
                pencil={PENCILS[index % PENCILS.length]}
                line={selected ? colors.ink : `${colors.ink}55`}
                lineWidth={selected ? 2.2 : 1.1}
                seed={seedFrom(key)}
                style={styles.scrap}
              >
                <Text
                  color={colors.ink}
                  numberOfLines={1}
                  style={{ fontFamily, fontSize: SAMPLE * scale, lineHeight: 40, textAlign: 'center' }}
                >
                  good day
                </Text>
              </SketchSheet>
            </View>
            <Text variant="caption" color={selected ? colors.ink : colors.inkMuted}>
              {name}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: { marginHorizontal: -24 },
  scraps: { paddingHorizontal: 24, paddingVertical: 10, gap: 12 },
  choice: { alignItems: 'center', gap: 6 },
  scrap: { width: 98, height: 64, alignItems: 'center', justifyContent: 'center' },
});
