import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { KeepsakeKind } from '@myhappyjar/core';
import { Sketch } from '@myhappyjar/ui';
import { KEEPSAKES } from '../../keepsakes/keepsakes';

/** Pictures of the 3D jar at different fill levels, rendered from the same scene. */
const STILLS = [
  { upTo: 0, source: require('../../../../assets/jar/jar-0.png') },
  { upTo: 4, source: require('../../../../assets/jar/jar-3.png') },
  { upTo: 14, source: require('../../../../assets/jar/jar-10.png') },
  { upTo: 34, source: require('../../../../assets/jar/jar-24.png') },
  { upTo: 72, source: require('../../../../assets/jar/jar-52.png') },
  { upTo: 125, source: require('../../../../assets/jar/jar-100.png') },
  { upTo: 190, source: require('../../../../assets/jar/jar-155.png') },
  { upTo: 265, source: require('../../../../assets/jar/jar-225.png') },
  { upTo: 335, source: require('../../../../assets/jar/jar-300.png') },
  { upTo: Infinity, source: require('../../../../assets/jar/jar-366.png') },
];

const ASPECT = 0.9;

/** Where each keepsake hangs on the picture, as shares of its width and height, and how large it is. */
const HOOKS: Record<KeepsakeKind, { x: number; y: number; size: number; lean: number }> = {
  first: { x: 0.45, y: 0.225, size: 0.145, lean: 0 },
  fifty: { x: 0.335, y: 0.222, size: 0.145, lean: 5 },
  hundred: { x: 0.235, y: 0.215, size: 0.145, lean: 11 },
  year: { x: 0.5, y: 0.07, size: 0.15, lean: 0 },
};

interface JarStillProps {
  count: number;
  /** The picture includes a margin for the jar's shadow. */
  height: number;
  keepsakes?: KeepsakeKind[];
}

/** A jar that does not move: on the shelf, and wherever the live scene cannot run. */
export function JarStill({ count, height, keepsakes = [] }: JarStillProps) {
  const still = STILLS.find(({ upTo }) => count <= upTo)!;
  const width = height * ASPECT;
  return (
    <View
      style={{ height, width }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Jar with ${count} ${count === 1 ? 'moment' : 'moments'}`}
    >
      <Image source={still.source} style={{ height, width }} resizeMode="contain" />
      {keepsakes.map((kind) => {
        const { x, y, size, lean } = HOOKS[kind];
        const side = size * height;
        const place = { left: x * width - side / 2, top: y * height, transform: [{ rotate: `${lean}deg` }] };
        return (
          <View key={kind} style={[styles.keepsake, place]}>
            <Sketch name={KEEPSAKES[kind].drawing} size={side} wash={KEEPSAKES[kind].tint} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({ keepsake: { position: 'absolute' } });
