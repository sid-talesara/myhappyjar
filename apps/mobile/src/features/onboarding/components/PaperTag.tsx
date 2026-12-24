import React, { useEffect, useMemo } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { Text, colors, penStroke, useTheme } from '@myhappyjar/ui';
import { playWriting } from '../../../services/sound';

const WIDTH = 234;
const HEIGHT = 258;
/** The tag on the jar is this many jar units wide. */
const ON_JAR = 0.54;

export interface TagPlace {
  x: number;
  y: number;
  /** Points in one jar unit. */
  unit: number;
}

interface PaperTagProps {
  year: number;
  name: string;
  onChange: (name: string) => void;
  onSubmit: () => void;
  /** Distance from the top of the screen to the tag. */
  top: number;
  screenWidth: number;
  /** Where the small tag hangs. The large one comes from there, and goes back. */
  jarTag: TagPlace;
  returning: boolean;
  onReturned: () => void;
}

/** The jar's tag, close enough to write on. */
export function PaperTag(props: PaperTagProps) {
  const { year, name, onChange, onSubmit, top, screenWidth, jarTag, returning, onReturned } = props;
  const reducedMotion = useReducedMotion();
  const { fontFamily, fontSize } = useTheme().typeScale.voice;
  const near = useSharedValue(0);

  useEffect(() => {
    const move = { duration: reducedMotion ? 0 : 620, easing: Easing.inOut(Easing.cubic) };
    if (!returning) near.value = withTiming(1, move);
    else
      near.value = withDelay(
        reducedMotion ? 0 : 120,
        withTiming(0, move, (finished) => {
          if (finished) runOnJS(onReturned)();
        }),
      );
    // onReturned belongs to the moment the tag was let go.
  }, [near, reducedMotion, returning]);

  const from = {
    x: jarTag.x - screenWidth / 2,
    y: jarTag.y - (top + HEIGHT / 2),
    scale: (jarTag.unit * ON_JAR) / WIDTH,
  };
  const place = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(near.value, [0, 1], [from.x, 0]) },
      { translateY: interpolate(near.value, [0, 1], [from.y, 0]) },
      { rotate: `${interpolate(near.value, [0, 0.6, 1], [4, -7, -2.5])}deg` },
      { scale: interpolate(near.value, [0, 1], [from.scale, 1]) },
    ],
  }));

  const paths = useMemo(() => {
    const [w, h, cut] = [WIDTH, HEIGHT, WIDTH * 0.3];
    const edge = [
      cut,
      4,
      w - cut,
      5,
      w - 5,
      cut,
      w - 7,
      h * 0.6,
      w - 4,
      h - 6,
      w * 0.5,
      h - 4,
      5,
      h - 7,
      7,
      h * 0.55,
      4,
      cut + 2,
      cut,
      4,
    ];
    // Corners are repeated so that the pen turns sharply there.
    const cornered = [
      cut,
      4,
      cut,
      4,
      w - cut,
      5,
      w - cut,
      5,
      w - 5,
      cut,
      w - 5,
      cut,
      w - 7,
      h * 0.6,
      w - 4,
      h - 6,
      w - 4,
      h - 6,
      w * 0.5,
      h - 4,
      5,
      h - 7,
      5,
      h - 7,
      7,
      h * 0.55,
      4,
      cut + 2,
      4,
      cut + 2,
      cut,
      4,
      cut,
      4,
    ];
    const hole: number[] = [];
    for (let i = 0; i <= 8; i++) hole.push(w / 2 + Math.cos(i * 0.785) * 14, 40 + Math.sin(i * 0.785) * 14);
    return {
      paper: `M${edge.join(' ')}Z`,
      edge: penStroke(cornered, { width: 2.6, seed: 4 }),
      hole: penStroke(hole, { width: 5, seed: 2, closed: true }),
      line: penStroke([38, 170, w / 2, 168, w - 38, 171], { width: 1.4, seed: 8 }),
    };
  }, []);

  return (
    <Animated.View style={[styles.root, { top, left: (screenWidth - WIDTH) / 2 }, place]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width={WIDTH} height={HEIGHT}>
          <Path d={paths.paper} fill="#FBF3E2" />
          <Path d={paths.hole} fill={colors.accentWarm} />
          <Path d={paths.line} fill={`${colors.ink}40`} />
          <Path d={paths.edge} fill={colors.ink} />
        </Svg>
      </View>
      <TextInput
        style={[styles.name, { fontFamily, fontSize: fontSize * 1.18 }]}
        value={name}
        onChangeText={(text) => {
          if (text.length > name.length) playWriting();
          onChange(text);
        }}
        onSubmitEditing={onSubmit}
        editable={!returning}
        placeholder="your name"
        placeholderTextColor={`${colors.ink}66`}
        maxLength={18}
        returnKeyType="done"
        autoCapitalize="words"
        autoCorrect={false}
        autoComplete="off"
        accessibilityLabel="Name on the tag, optional"
      />
      <Text variant="title" color={`${colors.ink}99`} style={styles.year}>
        {year}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', width: WIDTH, height: HEIGHT },
  name: {
    position: 'absolute',
    top: 104,
    left: 18,
    right: 18,
    height: 66,
    padding: 0,
    textAlign: 'center',
    color: colors.ink,
  },
  year: { position: 'absolute', top: 186, left: 0, right: 0, textAlign: 'center' },
});
