import React from 'react';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { playSound } from '../../src/services/sound';
import { Sketch, SketchLine, useTheme, type DrawingName } from '@myhappyjar/ui';

const TABS: { name: string; title: string; drawing: DrawingName }[] = [
  { name: 'jar', title: 'Jar', drawing: 'jar' },
  { name: 'memories', title: 'Memories', drawing: 'heart' },
  { name: 'streaks', title: 'Streaks', drawing: 'flame' },
  { name: 'shelf', title: 'Shelf', drawing: 'shelf' },
  { name: 'settings', title: 'Settings', drawing: 'gear' },
];

/** The five tabs. The drawing for the open tab is colored in. */
export default function TabsLayout() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenListeners={{ tabPress: () => playSound('press') }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.accentWarm,
        tabBarInactiveTintColor: theme.colors.inkMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.bg,
          borderTopWidth: 0,
          elevation: 0,
          shadowOpacity: 0,
          height: 64 + insets.bottom,
          paddingBottom: insets.bottom + 6,
          paddingTop: 6,
        },
        tabBarBackground: () => <SketchLine color={`${theme.colors.ink}40`} seed={3} />,
        tabBarLabelStyle: {
          fontFamily: theme.fontFamilies.sans,
          fontSize: 11,
        },
      }}
    >
      {TABS.map(({ name, title, drawing }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, focused }) => (
              <Sketch
                name={drawing}
                size={27}
                color={focused ? theme.colors.ink : color}
                wash={focused ? theme.colors.accentSoft : undefined}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
