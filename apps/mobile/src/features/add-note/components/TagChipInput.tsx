/** Up to five tags of 16 characters. A comma or Return adds one. */
import React, { useState } from 'react';
import { View, TextInput, Text, Pressable, StyleSheet } from 'react-native';
import { Sketch, SketchBox, seedFrom } from '@myhappyjar/ui';

const MAX_TAGS = 5;
const MAX_TAG_LENGTH = 16;

interface TagChipInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  autoFocus?: boolean;
}

export function TagChipInput({ value, onChange, autoFocus }: TagChipInputProps) {
  const [inputText, setInputText] = useState('');

  const addTag = (raw: string) => {
    const tag = raw.trim().toLowerCase().slice(0, MAX_TAG_LENGTH);
    if (!tag) return;
    if (value.includes(tag)) {
      setInputText('');
      return;
    }
    if (value.length >= MAX_TAGS) {
      setInputText('');
      return;
    }
    onChange([...value, tag]);
    setInputText('');
  };

  const removeTag = (tag: string) => {
    onChange(value.filter((t) => t !== tag));
  };

  const handleChangeText = (text: string) => {
    if (text.endsWith(',')) {
      addTag(text.slice(0, -1));
    } else {
      setInputText(text.slice(0, MAX_TAG_LENGTH));
    }
  };

  const handleSubmitEditing = () => {
    addTag(inputText);
  };

  const canAddMore = value.length < MAX_TAGS;

  return (
    <View style={styles.container}>
      <View style={styles.chipsRow}>
        {value.map((tag) => (
          <SketchBox key={tag} fill="#E2D5BF" radius={5} seed={seedFrom(tag)} style={styles.chip}>
            <Text style={styles.chipText}>#{tag}</Text>
            <Pressable
              onPress={() => removeTag(tag)}
              hitSlop={14}
              accessibilityLabel={`Remove tag ${tag}`}
              style={styles.chipRemoveButton}
            >
              <Sketch name="close" size={14} color="#7A6E64" />
            </Pressable>
          </SketchBox>
        ))}
        {canAddMore && (
          <TextInput
            style={styles.input}
            autoFocus={autoFocus}
            value={inputText}
            onChangeText={handleChangeText}
            onSubmitEditing={handleSubmitEditing}
            placeholder={value.length === 0 ? 'Add a tag' : 'Another tag'}
            onBlur={() => addTag(inputText)}
            accessibilityLabel="Add a tag"
            placeholderTextColor="rgba(122,110,100,0.7)"
            returnKeyType="done"
            blurOnSubmit={false}
            maxLength={MAX_TAG_LENGTH + 1} // +1 to allow trailing comma
            autoCapitalize="none"
            autoCorrect={false}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
    minHeight: 36,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  chipText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#2C231A', // ink
  },
  chipRemoveButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: '#2C231A',
    minWidth: 80,
    height: 32,
    padding: 0,
  },
});
