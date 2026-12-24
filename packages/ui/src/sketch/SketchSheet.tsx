import React, { useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type ViewProps } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../tokens/colors';
import { penStroke, scribble, sheetSides, washShape } from './pen';

export interface SketchSheetProps extends ViewProps {
  /** Base color of the paper. Leave out to draw only the pen lines. */
  fill?: string;
  /** Colored pencil, scribbled over the base. */
  pencil?: string;
  /** Null leaves out the pen strokes. */
  line?: string | null;
  lineWidth?: number;
  seed?: number;
}

/** A sheet of paper drawn from memory: crossing pen strokes, colored in with a pencil. */
export function SketchSheet({
  fill,
  pencil,
  line = colors.ink,
  lineWidth = 1.5,
  seed = 1,
  children,
  onLayout,
  ...props
}: SketchSheetProps) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const measure = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout;
    if (next.width !== width || next.height !== height) setSize({ width: next.width, height: next.height });
    onLayout?.(event);
  };
  const paths = useMemo(() => {
    if (width < 24 || height < 24) return null;
    const sides = sheetSides(width, height, seed);
    return {
      fill: washShape(sides.flat(), 6),
      pencil: scribble(width, height, seed),
      line: sides.map((side, i) => penStroke(side, { width: lineWidth, seed: seed + i })).join(''),
    };
  }, [width, height, lineWidth, seed]);

  return (
    <View {...props} onLayout={measure}>
      {paths && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={width} height={height}>
            {/* The color slips a little out from under the lines. */}
            {fill && <Path d={paths.fill} fill={fill} transform="translate(1.5 1.5)" />}
            {pencil && (
              <Path
                d={paths.pencil}
                fill="none"
                stroke={pencil}
                strokeOpacity={0.24}
                strokeWidth={8}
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
