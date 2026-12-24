import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { controlPressed } from '../pressed';
import { colors } from '../tokens/colors';
import { boxPoints, penStroke, washShape } from './pen';

const WIDTH = 54;
const HEIGHT = 32;
const KNOB = 24;
const track = {
  fill: washShape(boxPoints(WIDTH, HEIGHT, 16, 2, 4), 2),
  line: penStroke(boxPoints(WIDTH, HEIGHT, 16, 2, 6), { width: 1.6, seed: 2, closed: true }),
};
const knob = {
  fill: washShape(boxPoints(KNOB, KNOB, 12, 3, 7), 2),
  line: penStroke(boxPoints(KNOB, KNOB, 12, 3, 8), { width: 1.6, seed: 5, closed: true }),
};

interface SketchSwitchProps {
  value: boolean;
  onValueChange: (on: boolean) => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
}

export function SketchSwitch({ value, onValueChange, ...accessibility }: SketchSwitchProps) {
  const slide = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(slide, { toValue: value ? 1 : 0, duration: 160, useNativeDriver: true }).start();
  }, [value, slide]);

  return (
    <Pressable
      onPress={() => {
        controlPressed();
        onValueChange(!value);
      }}
      hitSlop={10}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      {...accessibility}
    >
      <Svg width={WIDTH} height={HEIGHT}>
        <Path d={track.fill} fill={value ? colors.accentWarm : colors.paperAlt} />
        <Path d={track.line} fill={colors.ink} />
      </Svg>
      <Animated.View
        style={[
          styles.knob,
          {
            transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [4, WIDTH - KNOB - 4] }) }],
          },
        ]}
      >
        <Svg width={KNOB} height={KNOB}>
          <Path d={knob.fill} fill={colors.bg} />
          <Path d={knob.line} fill={colors.ink} />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  knob: { position: 'absolute', top: (HEIGHT - KNOB) / 2, left: 0 },
});
