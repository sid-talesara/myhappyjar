import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';
import type { NoteColorEnum } from '@myhappyjar/core';
import { colors, penStroke, washShape } from '@myhappyjar/ui';
import { round, type Point } from '../scene/ink';
import { CELL_REACH, SHAPES } from '../scene/shapes';

interface FoldedNoteProps {
  mood: NoteColorEnum;
  size: number;
}

/** The shape a note of this mood folds into, as it looks inside the jar. */
export function FoldedNote({ mood, size }: FoldedNoteProps) {
  const paths = useMemo(() => {
    const { outline, facets, creases } = SHAPES[mood];
    const unit = size / 2 / CELL_REACH;
    const place = (points: Point[]) => points.flatMap(([x, y]) => [size / 2 + x * unit, size / 2 + y * unit]);
    const edge = round(outline);
    const line = size * 0.036;
    return {
      paper: washShape(place(edge), 3),
      edge: penStroke(place([...edge, edge[0], edge[1]]), { width: line, seed: 3 }),
      facets: facets.map(({ area, tone }) => ({ path: `M${place(area).join(' ')}Z`, tone })),
      creases: creases.map((crease, i) => penStroke(place(crease), { width: line * 0.6, seed: i + 5 })).join(''),
    };
  }, [mood, size]);
  const { paper, shade } = SHAPES[mood];
  const clip = `folded-${mood}-${size}`;

  return (
    <View pointerEvents="none">
      <Svg width={size} height={size}>
        <Defs>
          <ClipPath id={clip}>
            <Path d={paths.paper} />
          </ClipPath>
        </Defs>
        <Path d={paths.paper} fill={paper} />
        <G clipPath={`url(#${clip})`}>
          {paths.facets.map(({ path, tone }, i) => (
            <Path key={i} d={path} fill={shade} fillOpacity={tone} />
          ))}
        </G>
        <Path d={paths.creases} fill={colors.ink} />
        <Path d={paths.edge} fill={colors.ink} />
      </Svg>
    </View>
  );
}
