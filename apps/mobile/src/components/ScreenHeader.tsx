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
  /** A control at the end of the title's line. */
  action?: React.ReactNode;
}

export function ScreenHeader({ title, subtitle, dismiss, spoken, action }: ScreenHeaderProps) {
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
      <View style={styles.titleRow}>
        <Text variant={spoken ? 'voice' : 'display'} accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {action}
      </View>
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
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
});
