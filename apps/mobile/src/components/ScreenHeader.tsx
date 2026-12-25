import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { IconButton, Text, colors } from '@myhappyjar/ui';
import { SettingsGear } from './SettingsGear';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** Shown on pushed screens ("back") and modals ("close"). */
  dismiss?: 'back' | 'close';
  /** The jar is speaking, so its words are handwritten. */
  spoken?: boolean;
  /** The screen belongs to a tab, and has the way to Settings in its corner. */
  settings?: boolean;
}

export function ScreenHeader({ title, subtitle, dismiss, spoken, settings }: ScreenHeaderProps) {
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
      {/* Last, so that the title's text never lies over it and takes its touches. */}
      {settings && <SettingsGear right={-10} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: 12, paddingBottom: 16, gap: 4 },
  dismiss: { marginLeft: -12 },
});
