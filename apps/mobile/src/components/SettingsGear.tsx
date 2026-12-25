import React from 'react';
import type { ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { IconButton } from '@myhappyjar/ui';

/** The way to Settings, in the same corner of every tab. */
export function SettingsGear({ right }: { right: number }) {
  const router = useRouter();
  const corner: ViewStyle = { position: 'absolute', top: 2, right };
  return (
    <IconButton
      icon="gear"
      onPress={() => router.push('/settings')}
      accessibilityRole="button"
      accessibilityLabel="Settings"
      style={corner}
    />
  );
}
