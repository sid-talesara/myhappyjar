import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { Diag } from '../src/Diag';
import { Arrival } from '../src/components/Arrival';
import { SlipTable } from '../src/components/Slip';
import { DbProvider } from '../src/providers/DbProvider';
import { HandwritingProvider } from '../src/providers/HandwritingProvider';
import { SoundSwitch } from '../src/providers/SoundSwitch';
import { LockGate } from '../src/features/lock';
import { screenRoot } from '../src/services/screen';
import { fontMap } from '../src/theme/fonts';

// `Arrival` takes the splash screen away once it has put the same picture in its place.
SplashScreen.preventAutoHideAsync();
// The window behind every screen, seen during transitions and when the keyboard opens
SystemUI.setBackgroundColorAsync('#F5F0E8').catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontMap);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <View ref={screenRoot} style={StyleSheet.absoluteFill} pointerEvents="none" collapsable={false} />
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <DbProvider>
          <SoundSwitch />
          <HandwritingProvider>
            <LockGate>
              <Stack
                initialRouteName="index"
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: '#F5F0E8' },
                  // Android's own slide is long and flat. This one settles, like everything else.
                  animation: Platform.OS === 'android' ? 'fade_from_bottom' : 'default',
                }}
              >
                <Stack.Screen name="index" />
                <Stack.Screen name="onboarding" />
                {/* The introduction ends exactly where Home begins, so one fades into the other. */}
                <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
                <Stack.Screen
                  name="add-note"
                  options={{
                    presentation: 'transparentModal',
                    headerShown: false,
                    contentStyle: { backgroundColor: 'transparent' },
                    animation: 'fade',
                  }}
                />
                {/* Begins and ends with the jar exactly where Home shows it. */}
                <Stack.Screen name="peek" options={{ animation: 'fade', gestureEnabled: false }} />
                <Stack.Screen name="memory" options={{ animation: 'fade', gestureEnabled: false }} />
                <Stack.Screen name="settings" />
                <Stack.Screen name="set-pin" options={{ presentation: 'modal' }} />
                {/* A dark scene. Sliding it over the light shelf would flash. */}
                <Stack.Screen name="year/[id]" options={{ animation: 'fade' }} />
                <Stack.Screen name="keepsake" options={{ animation: 'fade' }} />
                <Stack.Screen name="keepsakes" options={{ presentation: 'modal' }} />
                <Stack.Screen name="share/jar/[id]" options={{ presentation: 'modal' }} />
                <Stack.Screen name="share/note/[id]" options={{ presentation: 'modal' }} />
              </Stack>
            </LockGate>
            <SlipTable />
          </HandwritingProvider>
        </DbProvider>
        <Arrival />
        <Diag />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
