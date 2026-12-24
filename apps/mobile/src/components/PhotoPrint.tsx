import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { Sketch, SketchBox, Text, seedFrom } from '@myhappyjar/ui';
import { mediaUri } from '../services/media';

interface PhotoPrintProps {
  source: string;
  accessibilityLabel: string;
  /** Turns the photo into place as it arrives. */
  landing?: boolean;
  onRemove?: () => void;
  /** The photo is showing at its own shape, or turned out to be gone. */
  onReady?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** A photo as a small print, taped down a little crooked. Each keeps its own angle. */
export function PhotoPrint({ source, accessibilityLabel, landing = false, onRemove, onReady, style }: PhotoPrintProps) {
  const uri = mediaUri(source);
  const [ratio, setRatio] = useState(4 / 3);
  const [missing, setMissing] = useState(false);
  const [measured, setMeasured] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const seed = seedFrom(source);
  const lean = Math.round(seed * 10) % 2 === 0 ? 1 : -1;
  const tilt = lean * (1.6 + (seed % 1.4));

  const reducedMotion = useReducedMotion();
  const landed = useSharedValue(landing && !reducedMotion ? 0 : 1);
  useEffect(() => {
    landed.value = withSpring(1, { damping: 11, stiffness: 130 });
  }, [landed]);
  const printStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, landed.value * 3),
    transform: [
      { translateY: (1 - landed.value) * -60 },
      { rotate: `${tilt + (1 - landed.value) * lean * 16}deg` },
      { scale: 1 + (1 - landed.value) * 0.18 },
    ],
  }));

  useEffect(() => {
    let current = true;
    setMissing(false);
    setMeasured(false);
    setLoaded(false);
    Image.getSize(
      uri,
      (width, height) => {
        if (!current) return;
        setRatio(Math.min(1.8, Math.max(0.8, width / height)));
        setMeasured(true);
      },
      () => current && setMissing(true),
    );
    return () => {
      current = false;
    };
  }, [uri]);

  const ready = missing || (measured && loaded);
  useEffect(() => {
    if (ready) onReady?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (missing && !onRemove) {
    return (
      <Text variant="caption" style={styles.missing}>
        This note’s photo is no longer on this phone.
      </Text>
    );
  }
  return (
    <Animated.View style={[styles.print, ratio === 1 && styles.instant, style, printStyle]}>
      <Image
        source={{ uri }}
        style={[styles.photo, { aspectRatio: ratio }]}
        onLoad={() => setLoaded(true)}
        // Android fades photos in after they load, which a picture taken right away would catch halfway.
        fadeDuration={onReady ? 0 : undefined}
        accessibilityLabel={accessibilityLabel}
      />
      <View style={[styles.tapeSpot, { transform: [{ rotate: `${-lean * 5}deg` }] }]} pointerEvents="none">
        <SketchBox fill="rgba(226, 203, 160, 0.82)" radius={2} seed={seed} style={styles.tape} />
      </View>
      {onRemove && (
        <Pressable
          onPress={onRemove}
          style={styles.remove}
          accessibilityRole="button"
          accessibilityLabel="Remove photo"
        >
          <SketchBox fill="#F5F0E8" line="#2C231A" radius={14} seed={3} style={styles.removeMark}>
            <Sketch name="close" size={16} />
          </SketchBox>
        </Pressable>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  print: {
    alignSelf: 'center',
    width: '82%',
    padding: 8,
    paddingBottom: 20,
    marginVertical: 10,
    backgroundColor: '#FBF7EE',
    shadowColor: '#2C231A',
    shadowOpacity: 0.16,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  // Square photos come from the instant camera, whose prints have a deep lower edge.
  instant: { paddingBottom: 34 },
  photo: { width: '100%', backgroundColor: '#E2D5BF' },
  tapeSpot: { position: 'absolute', top: -10, left: 0, right: 0, alignItems: 'center' },
  tape: { width: 76, height: 22 },
  remove: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeMark: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  missing: { color: 'rgba(44,35,26,0.74)' },
});
