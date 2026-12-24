import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Sketch, SketchBox, Text, colors, fontFamilies } from '@myhappyjar/ui';
import { playSound } from '../../services/sound';
import { PIN_LENGTH } from './pin';

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['', '0', 'back'],
];

interface PinPadProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function PinPad({ value, onChange, disabled }: PinPadProps) {
  const press = (key: string) => {
    playSound('press');
    if (key === 'back') onChange(value.slice(0, -1));
    else if (value.length < PIN_LENGTH) onChange(value + key);
  };

  return (
    <View style={styles.pad}>
      <View style={styles.dots} accessible accessibilityLabel={`${value.length} of ${PIN_LENGTH} digits entered`}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <View key={i} style={[styles.dot, i < value.length && styles.dotFilled]} />
        ))}
      </View>
      {ROWS.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((key) =>
            key === '' ? (
              <View key="blank" style={styles.key} />
            ) : (
              <Pressable
                key={key}
                onPress={() => press(key)}
                disabled={disabled}
                style={({ pressed }) => [styles.key, (pressed || disabled) && styles.dim]}
                accessibilityRole="button"
                accessibilityLabel={key === 'back' ? 'Delete digit' : key}
              >
                {key === 'back' ? (
                  <Sketch name="backspace" size={30} />
                ) : (
                  <SketchBox
                    fill={colors.paper}
                    line={colors.ink}
                    radius={36}
                    seed={Number(key) + 1}
                    style={styles.key}
                  >
                    <Text style={styles.number}>{key}</Text>
                  </SketchBox>
                )}
              </Pressable>
            ),
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { alignItems: 'center', gap: 14 },
  dots: { flexDirection: 'row', gap: 18, marginBottom: 22 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: colors.ink },
  dotFilled: { backgroundColor: colors.ink },
  row: { flexDirection: 'row', gap: 22 },
  key: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.5 },
  number: { fontFamily: fontFamilies.serif, fontSize: 28, lineHeight: 36 },
});
