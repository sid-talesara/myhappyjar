import React, { useEffect } from 'react';
import { useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sketch, SketchLine, useTheme, type DrawingName } from '@myhappyjar/ui';
import { SOFT, SWAP_MS } from '../../src/theme/motion';

const TABS: { name: string; title: string; drawing: DrawingName }[] = [
  { name: 'jar', title: 'Jar', drawing: 'jar' },
  { name: 'memories', title: 'Memories', drawing: 'heart' },
  { name: 'shelf', title: 'Shelf', drawing: 'shelf' },
];

/** The three tabs. The drawing for the open tab is colored in. */
export default function TabsLayout() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { fontScale } = useWindowDimensions();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: reducedMotion ? 'none' : 'fade',
        transitionSpec: { animation: 'timing', config: { duration: SWAP_MS } },
        sceneStyle: { backgroundColor: theme.colors.bg },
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
          // Follows the phone's text size as far as the bar has room for.
          fontSize: 11 * Math.min(1.2, Math.max(1, fontScale)),
        },
        tabBarAllowFontScaling: false,
      }}
    >
      {TABS.map(({ name, title, drawing }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, focused }) => <TabDrawing name={drawing} color={color} focused={focused} />,
          }}
        />
      ))}
    </Tabs>
  );
}

/** Dips as it is chosen, like a stamp, and is colored in. */
function TabDrawing({ name, color, focused }: { name: DrawingName; color: string; focused: boolean }) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const size = useSharedValue(1);
  useEffect(() => {
    if (!focused || reducedMotion) return;
    size.value = withSequence(
      withTiming(0.88, { duration: 80, easing: SOFT }),
      withTiming(1, { duration: 240, easing: SOFT }),
    );
  }, [focused, reducedMotion, size]);
  const dipping = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return (
    <Animated.View style={dipping}>
      <Sketch
        name={name}
        size={27}
        color={focused ? colors.ink : color}
        wash={focused ? colors.accentSoft : undefined}
      />
    </Animated.View>
  );
}
