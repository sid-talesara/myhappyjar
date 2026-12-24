import React from 'react';
import { Image } from 'react-native';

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

interface JarStillProps {
  count: number;
  /** The picture includes a margin for the jar's shadow. */
  height: number;
}

/** A jar that does not move: on the shelf, and wherever the live scene cannot run. */
export function JarStill({ count, height }: JarStillProps) {
  const still = STILLS.find(({ upTo }) => count <= upTo)!;
  return (
    <Image
      source={still.source}
      style={{ height, width: height * ASPECT }}
      resizeMode="contain"
      accessible
      accessibilityLabel={`Jar with ${count} ${count === 1 ? 'moment' : 'moments'}`}
    />
  );
}
