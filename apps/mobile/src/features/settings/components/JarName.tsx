import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { SketchLine, Text, colors, useTheme } from '@myhappyjar/ui';

/** How long to wait after the last letter before the jar's tag is written again. */
const PAUSE_MS = 500;

interface JarNameProps {
  value: string | null;
  onChange: (name: string | null) => void;
}

/** The name on the jar's tag. It is kept as it is typed. */
export function JarName({ value, onChange }: JarNameProps) {
  const { fontFamily, fontSize } = useTheme().typeScale.voice;
  const [name, setName] = useState(value ?? '');
  const unsaved = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const save = useRef(() => {});
  save.current = () => {
    clearTimeout(timer.current);
    if (unsaved.current === null) return;
    onChange(unsaved.current.trim() || null);
    unsaved.current = null;
  };
  useEffect(() => () => save.current(), []);

  return (
    <View style={styles.root}>
      <View style={styles.label}>
        <Text variant="body">Name on your jar</Text>
        <Text variant="caption" color={colors.inkMuted}>
          Written on its tag
        </Text>
      </View>
      <View style={styles.field}>
        <TextInput
          style={[styles.input, { fontFamily, fontSize: fontSize * 0.86 }]}
          value={name}
          onChangeText={(text) => {
            setName(text);
            unsaved.current = text;
            clearTimeout(timer.current);
            timer.current = setTimeout(() => save.current(), PAUSE_MS);
          }}
          onBlur={() => save.current()}
          placeholder="your name"
          placeholderTextColor={`${colors.ink}66`}
          maxLength={18}
          returnKeyType="done"
          autoCapitalize="words"
          autoCorrect={false}
          autoComplete="off"
          accessibilityLabel="Name on your jar"
        />
        <SketchLine color={`${colors.ink}55`} seed={5} style={styles.line} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 68 },
  label: { flex: 1 },
  field: { width: 150 },
  input: { height: 46, padding: 0, textAlign: 'center', color: colors.ink },
  line: { position: 'absolute', left: 0, right: 0, bottom: 4 },
});
