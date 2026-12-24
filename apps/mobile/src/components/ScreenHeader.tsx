import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, X } from 'phosphor-react-native';
import { IconButton, Text, colors } from '@myhappyjar/ui';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** Shown on pushed screens ("back") and modals ("close"). */
  dismiss?: 'back' | 'close';
}

export function ScreenHeader({ title, subtitle, dismiss }: ScreenHeaderProps) {
  const router = useRouter();
  return (
    <View style={styles.header}>
      {dismiss && (
        <IconButton
          icon={dismiss === 'back' ? ArrowLeft : X}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={dismiss === 'back' ? 'Back' : 'Close'}
          style={styles.dismiss}
        />
      )}
      <Text variant="display" accessibilityRole="header">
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
