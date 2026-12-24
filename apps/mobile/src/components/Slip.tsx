import React, { useEffect, useState } from 'react';
import { BackHandler, Keyboard, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { FullWindowOverlay } from 'react-native-screens';
import { Button, SketchBox, SketchSheet, Text, colors, seedFrom } from '@myhappyjar/ui';
import { playSound } from '../services/sound';

export interface SlipAction {
  label: string;
  onPress?: () => void;
  /** The way out that changes nothing. It is also what tapping beside the slip does. */
  quiet?: boolean;
  /** Something is lost for good. The other way out is then the one that stands out. */
  harm?: boolean;
}

interface SlipWords {
  title: string;
  body?: string;
  actions: SlipAction[];
}

const waiting: SlipWords[] = [];
let changed: () => void = () => {};

/**
 * Asks or tells the user something on a slip of paper, in place of the phone's own alert.
 * With no actions, it only has to be put away. Slips are shown one at a time.
 */
export function showSlip(title: string, body?: string, actions: SlipAction[] = [{ label: 'All right', quiet: true }]) {
  waiting.push({ title, body, actions });
  changed();
}

/** iOS shows modal screens in front of the app's root view, so a plain overlay would sit behind them. */
const Overlay = Platform.OS === 'ios' ? FullWindowOverlay : React.Fragment;

/** Where slips appear. Mounted once, over everything else. */
export function SlipTable() {
  const [current, setCurrent] = useState<SlipWords | null>(null);
  useEffect(() => {
    changed = () => setCurrent(waiting[0] ?? null);
    changed();
    return () => {
      changed = () => {};
    };
  }, []);

  if (!current) return null;
  return (
    <Overlay>
      <Slip
        key={waiting.length + current.title}
        words={current}
        onGone={(action) => {
          waiting.shift();
          changed();
          action?.onPress?.();
        }}
      />
    </Overlay>
  );
}

function Slip({ words, onGone }: { words: SlipWords; onGone: (action?: SlipAction) => void }) {
  const { title, body, actions } = words;
  const { height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const seed = seedFrom(title);
  const lean = Math.round(seed * 10) % 2 === 0 ? 1 : -1;
  const drop = useSharedValue(reducedMotion ? 1 : 0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    Keyboard.dismiss();
    playSound('slide', 0.7);
    drop.value = reducedMotion ? 1 : withSpring(1, { damping: 15, stiffness: 150 });
  }, [drop, reducedMotion]);

  const leave = (action?: SlipAction) => {
    if (leaving) return;
    setLeaving(true);
    drop.value = withTiming(2, { duration: reducedMotion ? 0 : 190, easing: Easing.in(Easing.quad) }, () =>
      runOnJS(onGone)(action),
    );
  };
  const harmful = actions.some((action) => action.harm);
  const plain = (action: SlipAction) => (harmful ? !action.quiet : Boolean(action.quiet));
  const quiet = actions.find((action) => action.quiet);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      leave(quiet);
      return true;
    });
    return () => subscription.remove();
  });

  const falling = useAnimatedStyle(() => {
    const t = drop.value;
    return {
      // Springing into place takes it a little past 1.
      opacity: Math.min(1, t * 2.5, (2 - t) * 1.6),
      transform: [
        { translateY: t > 1 ? (t - 1) * 46 : (1 - t) * -height * 0.2 },
        { rotate: `${lean * (0.9 + (1 - t) * 7)}deg` },
      ],
    };
  });

  return (
    <View style={styles.root} accessibilityViewIsModal>
      <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} style={styles.scrim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => leave(quiet)} accessible={false} />
      </Animated.View>
      <Animated.View style={[styles.slip, falling]} accessibilityRole="alert">
        <SketchSheet fill={colors.paper} pencil={colors.paperAlt} seed={seed % 9} style={styles.paper}>
          <Text variant="voice" style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {body && (
            <Text variant="body" style={styles.body}>
              {body}
            </Text>
          )}
          <View style={styles.actions}>
            {[...actions]
              .sort((a, b) => Number(plain(a)) - Number(plain(b)))
              .map((action) => (
                <Button
                  key={action.label}
                  variant={actions.length === 1 ? 'secondary' : plain(action) ? 'ghost' : 'primary'}
                  label={action.label}
                  onPress={() => leave(action)}
                />
              ))}
          </View>
        </SketchSheet>
        <View style={[styles.tapeSpot, { transform: [{ rotate: `${-lean * 4}deg` }] }]} pointerEvents="none">
          <SketchBox fill="rgba(226, 203, 160, 0.92)" radius={2} seed={seed} style={styles.tape} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', padding: 28 },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(44, 35, 26, 0.42)' },
  slip: { width: '100%', maxWidth: 360 },
  paper: { paddingHorizontal: 24, paddingTop: 30, paddingBottom: 18, gap: 8 },
  title: { fontSize: 25, lineHeight: 36, textAlign: 'center' },
  body: { textAlign: 'center', fontSize: 15, lineHeight: 22 },
  actions: { marginTop: 14, gap: 4 },
  tapeSpot: { position: 'absolute', top: -11, left: 0, right: 0, alignItems: 'center' },
  tape: { width: 84, height: 24 },
});
