import React, { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { penStroke } from './pen';

interface SketchLineProps {
  color: string;
  lineWidth?: number;
  seed?: number;
  style?: StyleProp<ViewStyle>;
}

/** A line drawn across the space it is given. */
export function SketchLine({ color, lineWidth = 1.6, seed = 1, style }: SketchLineProps) {
  const [width, setWidth] = useState(0);
  const height = lineWidth + 3;
  const points: number[] = [];
  const pieces = Math.max(2, Math.round(width / 60));
  for (let i = 0; i <= pieces; i++) points.push((width * i) / pieces, height / 2 + Math.sin(i * 2.1 + seed) * 0.7);
  return (
    <View
      style={[{ height }, style]}
      pointerEvents="none"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {width > 0 && (
        <Svg width={width} height={height}>
          <Path d={penStroke(points, { width: lineWidth, seed })} fill={color} />
        </Svg>
      )}
    </View>
  );
}
