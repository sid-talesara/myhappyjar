import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, SketchSwitch, Text, colors } from '@myhappyjar/ui';
import { useScreenSize } from '../../hooks/useScreenSize';
import { ScreenHeader } from '../../components/ScreenHeader';
import { showSlip } from '../../components/Slip';
import { shareCard } from '../../services/sharing';

export interface ShareChoice {
  label: string;
  value: boolean;
  onChange: (on: boolean) => void;
}

interface ShareScreenProps {
  title: string;
  /** What the picture's file is called, after "my-happy-jar-". */
  fileName: string;
  /** False while part of the picture is still being drawn. */
  ready?: boolean;
  /** What the user can leave out or put in. */
  choices: ShareChoice[];
  /** The picture, for the width it is given. */
  children: (width: number) => React.ReactNode;
}

/** Shows exactly the picture that would be shared, and lets the user decide. */
export function ShareScreen({ title, fileName, ready = true, choices, children }: ShareScreenProps) {
  const window = useScreenSize();
  const width = Math.min(window.width - 72, 340);
  const card = useRef<View>(null);
  const [size, setSize] = useState({ width, height: width * 1.25 });
  const [busy, setBusy] = useState(false);

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await shareCard(card, size, fileName);
    } catch (error) {
      console.warn('Sharing a picture failed', error);
      showSlip('That didn’t get shared', 'Your phone may be low on space. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title={title} dismiss="close" />
        <View style={styles.lifted}>
          <View ref={card} collapsable={false} onLayout={(event) => setSize(event.nativeEvent.layout)}>
            {children(width)}
          </View>
        </View>
        {choices.map(({ label, value, onChange }) => (
          <View key={label} style={styles.choice}>
            <Text variant="body">{label}</Text>
            <SketchSwitch value={value} onValueChange={onChange} accessibilityLabel={label} />
          </View>
        ))}
      </ScrollView>
      <View style={styles.actions}>
        <Button size="lg" label="Share picture" onPress={share} disabled={busy || !ready} />
        <Text variant="caption" color={colors.inkMuted} style={styles.center}>
          Made on this phone. It goes only where you send it.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 24, paddingBottom: 20 },
  lifted: {
    alignSelf: 'center',
    marginBottom: 20,
    backgroundColor: colors.bg,
    shadowColor: '#2C231A',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  choice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52 },
  actions: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 10, gap: 8 },
  center: { textAlign: 'center' },
});
