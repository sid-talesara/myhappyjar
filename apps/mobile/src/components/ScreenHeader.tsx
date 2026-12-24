import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { IconButton, Text, colors } from '@myhappyjar/ui';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** Shown on pushed screens ("back") and modals ("close"). */
  dismiss?: 'back' | 'close';
  /** The jar is speaking, so its words are handwritten. */
  spoken?: boolean;
}

export function ScreenHeader({ title, subtitle, dismiss, spoken }: ScreenHeaderProps) {
  const router = useRouter();
  return (
    <View style={styles.header}>
      {dismiss && (
        <IconButton
          icon={dismiss === 'back' ? 'back' : 'close'}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={dismiss === 'back' ? 'Back' : 'Close'}
          style={styles.dismiss}
        />
      )}
      <Text variant={spoken ? 'voice' : 'display'} accessibilityRole="header">
        {title}
      </Text>
      {subtitle && (
        <Text variant="body" color={colors.inkMuted}>
          {subtitle}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: 12, paddingBottom: 16, gap: 4 },
  dismiss: { marginLeft: -12 },
});
