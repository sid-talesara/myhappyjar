import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';
import { Press } from '@myhappyjar/ui';
import { SOFT, SWAP_MS } from '../../../theme/motion';
import { BLANK } from '../darkroom/Darkroom';
import { FILMS } from '../darkroom/films';

const SIZE = 40;

interface FilmStripProps {
  /** Every film's sample side by side in one picture, once it is ready. */
  samples: string | null;
  film: number;
  onFilm: (film: number) => void;
}

/** The photo as a row of tiny prints, one for each film. */
export function FilmStrip({ samples, film, onFilm }: FilmStripProps) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {FILMS.map(({ name }, index) => (
        <Press
          key={name}
          onPress={() => onFilm(index)}
          style={styles.place}
          accessibilityRole="radio"
          accessibilityLabel={`${name} film`}
          accessibilityState={{ checked: index === film }}
        >
          <Sample index={index} chosen={index === film} samples={samples} />
        </Press>
      ))}
    </View>
  );
}

/** Lifted off the table a little when it is the chosen one. */
function Sample({ index, chosen, samples }: { index: number; chosen: boolean; samples: string | null }) {
  const reducedMotion = useReducedMotion();
  const lifting = useAnimatedStyle(() => {
    const timing = { duration: reducedMotion ? 0 : SWAP_MS, easing: SOFT };
    return {
      opacity: withTiming(chosen ? 1 : 0.72, timing),
      transform: [{ rotate: `${index % 2 ? 2 : -2.5}deg` }, { translateY: withTiming(chosen ? -7 : 0, timing) }],
    };
  });
  return (
    <Animated.View style={[styles.print, lifting]}>
      <View style={styles.photo}>
        {samples && (
          <Image
            source={{ uri: samples }}
            style={[styles.samples, { left: -index * SIZE }]}
            resizeMode="stretch"
            fadeDuration={0}
          />
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 4 },
  place: { width: SIZE + 10, height: 66, alignItems: 'center', justifyContent: 'flex-end' },
  print: { padding: 3, paddingBottom: 9, backgroundColor: '#FBF7EE' },
  photo: { width: SIZE, height: SIZE, overflow: 'hidden', backgroundColor: BLANK },
  samples: { position: 'absolute', top: 0, width: SIZE * FILMS.length, height: SIZE },
});
