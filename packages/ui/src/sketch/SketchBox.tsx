import React, { useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type ViewProps } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { boxPoints, penStroke, scribble, washShape } from './pen';

export interface SketchBoxProps extends ViewProps {
  fill?: string;
  /** Pen color. Leave out for a cut-paper edge with no line. */
  line?: string;
  /** Colored pencil, scribbled over the fill. */
  pencil?: string;
  lineWidth?: number;
  radius?: number;
  seed?: number;
}

/** A box with a hand-drawn edge around its children. */
export function SketchBox({
  fill,
  line,
  pencil,
  lineWidth = 1.6,
  radius = 10,
  seed = 1,
  children,
  onLayout,
  ...props
}: SketchBoxProps) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const measure = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout;
    if (next.width !== width || next.height !== height) setSize({ width: next.width, height: next.height });
    onLayout?.(event);
  };
  const paths = useMemo(() => {
    if (width < 8 || height < 8) return null;
    return {
      fill: washShape(boxPoints(width, height, radius, 1.5, seed), 3),
      line: penStroke(boxPoints(width, height, radius, 1.5, seed + 2), { width: lineWidth, seed, closed: true }),
    };
  }, [width, height, radius, lineWidth, seed]);

  return (
    <View {...props} onLayout={measure}>
      {paths && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={width} height={height}>
            {fill && <Path d={paths.fill} fill={fill} />}
            {pencil && (
              <Path
                d={scribble(width, height, seed, 7)}
                fill="none"
                stroke={pencil}
                strokeOpacity={0.45}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {line && <Path d={paths.line} fill={line} />}
          </Svg>
        </View>
      )}
      {children}
    </View>
  );
}
