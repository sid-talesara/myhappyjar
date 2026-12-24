import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { SlipTable } from '../src/components/Slip';
import { DbProvider } from '../src/providers/DbProvider';
import { HandwritingProvider } from '../src/providers/HandwritingProvider';
import { SoundSwitch } from '../src/providers/SoundSwitch';
import { LockGate } from '../src/features/lock';
import { fontMap } from '../src/theme/fonts';

// Keep splash visible while fonts load
SplashScreen.preventAutoHideAsync();
// The window behind every screen, seen during transitions and when the keyboard opens
SystemUI.setBackgroundColorAsync('#F5F0E8').catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontMap);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <DbProvider>
          <SoundSwitch />
          <HandwritingProvider>
            <LockGate>
              <Stack
                initialRouteName="index"
                screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F5F0E8' } }}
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
                <Stack.Screen name="year/[id]" />
                <Stack.Screen name="keepsake" options={{ animation: 'fade' }} />
                <Stack.Screen name="keepsakes" options={{ presentation: 'modal' }} />
                <Stack.Screen name="share/jar/[id]" options={{ presentation: 'modal' }} />
                <Stack.Screen name="share/note/[id]" options={{ presentation: 'modal' }} />
              </Stack>
            </LockGate>
            <SlipTable />
          </HandwritingProvider>
        </DbProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
