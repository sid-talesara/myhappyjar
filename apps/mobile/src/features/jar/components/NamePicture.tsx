import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, useTheme } from '@myhappyjar/ui';
import { photographPage } from '../../../services/photograph';
import { NAME_SHAPE } from '../scene/shaders';

const WIDTH = 260;

/** The last name written out, so that each new scene does not have to do it again. */
let written: { key: string; picture: TexImageSource } | null = null;

interface NamePictureProps {
  name: string | null;
  onReady: (picture: TexImageSource | null) => void;
}

/** Writes the owner's name out of sight and photographs it, because GL cannot draw text. */
export function NamePicture({ name, onReady }: NamePictureProps) {
  const { handwritten } = useTheme().fontFamilies;
  const words = name?.trim() ?? '';
  const key = `${handwritten}/${words}`;
  const page = useRef<View>(null);
  const ready = useRef(onReady);
  ready.current = onReady;
  const [laidOut, setLaidOut] = useState(false);
  const known = !words || written?.key === key;

  useEffect(() => {
    if (known) {
      ready.current(words ? written!.picture : null);
      return;
    }
    if (!laidOut) return;
    let current = true;
    void photographPage(page).then((photo) => {
      if (photo) written = { key, picture: photo.source };
      if (current) ready.current(photo?.source ?? null);
    });
    return () => {
      current = false;
    };
  }, [key, known, laidOut, words]);

  if (known) return null;
  return (
    <View
      style={styles.away}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View ref={page} collapsable={false} style={styles.page} onLayout={() => setLaidOut(true)}>
        <Text
          variant="voice"
          color="#000000"
          numberOfLines={1}
          adjustsFontSizeToFit
          allowFontScaling={false}
          style={[styles.name, { fontSize: Math.min(84, 520 / words.length) }]}
        >
          {words}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  away: { position: 'absolute', left: -WIDTH * 8, top: 0 },
  page: { width: WIDTH, height: WIDTH * NAME_SHAPE, backgroundColor: '#FFFFFF', justifyContent: 'center' },
  name: { lineHeight: 92, textAlign: 'center', paddingHorizontal: 4 },
});
