import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { JarRepository, KeepsakeRepository } from '@myhappyjar/core';
import { Button, Text, colors } from '@myhappyjar/ui';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useDataVersion } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { KeepsakeString } from './KeepsakeString';

/** Every keepsake from every jar. A finished year shows only what it earned. */
export function KeepsakesScreen() {
  const db = useDb();
  const router = useRouter();
  const version = useDataVersion();
  const jars = useMemo(() => {
    const repo = new KeepsakeRepository(db);
    repo.sync();
    const all = repo.listAll();
    return new JarRepository(db)
      .list()
      .map((jar) => ({ jar, keepsakes: all.filter(({ year }) => year === jar.year) }))
      .filter(({ jar, keepsakes }) => !jar.is_completed || keepsakes.length > 0);
  }, [db, version]);

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader
          title="Keepsakes"
          subtitle="Your jar collects these as it fills. Once one is yours, it stays yours."
          dismiss="close"
        />
        {jars.map(({ jar, keepsakes }) => (
          <View key={jar.id} style={styles.jar}>
            <Text variant="title" style={styles.year} accessibilityRole="header">
              {jar.year}
            </Text>
            <KeepsakeString keepsakes={keepsakes} filling={!jar.is_completed} />
            {keepsakes.length > 0 && (
              <Button
                variant="secondary"
                label={`Share my ${jar.year} jar`}
                onPress={() => router.push({ pathname: '/share/jar/[id]', params: { id: String(jar.id) } })}
                style={styles.share}
              />
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 24, paddingBottom: 40 },
  jar: { marginTop: 14, marginBottom: 26 },
  year: { marginBottom: 8 },
  share: { marginTop: 18 },
});
