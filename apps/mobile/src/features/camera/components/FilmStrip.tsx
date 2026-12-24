import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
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
      {FILMS.map(({ name }, index) => {
        const chosen = index === film;
        return (
          <Pressable
            key={name}
            onPress={() => onFilm(index)}
            style={styles.place}
            accessibilityRole="radio"
            accessibilityLabel={`${name} film`}
            accessibilityState={{ checked: chosen }}
          >
            <View
              style={[
                styles.print,
                { transform: [{ rotate: `${index % 2 ? 2 : -2.5}deg` }, { translateY: chosen ? -7 : 0 }] },
                !chosen && styles.resting,
              ]}
            >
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
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 4 },
  place: { width: SIZE + 10, height: 66, alignItems: 'center', justifyContent: 'flex-end' },
  print: { padding: 3, paddingBottom: 9, backgroundColor: '#FBF7EE' },
  resting: { opacity: 0.72 },
  photo: { width: SIZE, height: SIZE, overflow: 'hidden', backgroundColor: BLANK },
  samples: { position: 'absolute', top: 0, width: SIZE * FILMS.length, height: SIZE },
});
