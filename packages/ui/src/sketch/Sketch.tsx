import React from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../tokens/colors';
import { drawings, type Drawing, type DrawingName } from './drawings';
import { penStroke, seedFrom, washShape } from './pen';

const drawn = new Map<string, { ink: string; wash: string | null; accents: { path: string; fill: string }[] }>();

function draw(name: DrawingName, weight: number) {
  const key = `${name}/${weight}`;
  let paths = drawn.get(key);
  if (!paths) {
    const { ink, wash, accents = [], ...drawing }: Drawing = drawings[name];
    const pen = drawing.pen * weight;
    const seed = seedFrom(name);
    paths = {
      ink: ink.map((points, i) => penStroke(points, { width: pen, seed: seed + i })).join(''),
      wash: wash ? washShape(wash, pen) : null,
      accents: accents.map(({ area, fill }) => ({ path: washShape(area, pen / 2), fill })),
    };
    drawn.set(key, paths);
  }
  return paths;
}

export interface SketchProps {
  name: DrawingName;
  size?: number;
  color?: string;
  /** Colors the drawing in, a little outside the lines. */
  wash?: string;
  /** Less than 1 draws with a finer pen, for a drawing shown large. */
  weight?: number;
}

/** One of the app's own pen drawings. */
export function Sketch({ name, size = 24, color = colors.ink, wash, weight = 1 }: SketchProps) {
  const { grid, pen }: Drawing = drawings[name];
  const paths = draw(name, weight);
  const slip = pen * 0.5;
  return (
    <View pointerEvents="none">
      <Svg width={size} height={size} viewBox={`0 0 ${grid} ${grid}`}>
        {wash && paths.wash && <Path d={paths.wash} fill={wash} transform={`translate(${slip} ${slip})`} />}
        {wash &&
          paths.accents.map(({ path, fill }, i) => (
            <Path key={i} d={path} fill={fill} transform={`translate(${slip / 2} ${slip / 2})`} />
          ))}
        <Path d={paths.ink} fill={color} />
      </Svg>
    </View>
  );
}
