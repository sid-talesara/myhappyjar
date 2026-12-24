import React, { useEffect, useMemo, useState } from 'react';
import { Image, PixelRatio, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import {
  JarRepository,
  KeepsakeRepository,
  NoteRepository,
  PreferencesRepository,
  type Jar,
  type KeepsakeKind,
} from '@myhappyjar/core';
import { Text, colors } from '@myhappyjar/ui';
import { useDb } from '../../providers/DbProvider';
import { deleteTemporary } from '../../services/media';
import { JarStill, type JarNote } from '../jar';
import { noteLooks } from '../jar/components/JarCanvas';
import { NamePicture } from '../jar/components/NamePicture';
import { drawPortrait } from '../jar/scene/portrait';
import { CardPaper } from './CardPaper';
import { ShareScreen, type ShareChoice } from './ShareScreen';

/** A picture of a whole jar: its notes stay folded, so nothing written in it can be read. */
export function ShareJarScreen({ jarId }: { jarId: number }) {
  const db = useDb();
  const [{ jar, notes, keepsakes, owner }] = useState(() => {
    const found = new JarRepository(db).getById(jarId);
    const repo = new KeepsakeRepository(db);
    repo.sync();
    return {
      jar: found,
      notes: found ? new NoteRepository(db).listByJar(found.id) : [],
      keepsakes: found ? repo.listByYear(found.year).map(({ kind }) => kind) : [],
      owner: new PreferencesRepository(db).get()?.owner_name?.trim() || null,
    };
  });
  const [withName, setWithName] = useState(false);
  const [drawn, setDrawn] = useState(false);
  if (!jar) return <Redirect href="/shelf" />;

  const choices: ShareChoice[] = owner
    ? [
        {
          label: 'Show my name on the tag',
          value: withName,
          onChange: (on) => {
            setDrawn(false);
            setWithName(on);
          },
        },
      ]
    : [];
  return (
    <ShareScreen title="Share your jar" fileName={String(jar.year)} choices={choices} ready={drawn}>
      {(width) => (
        <JarCard {...{ jar, notes, keepsakes, width }} owner={withName ? owner : null} onDrawn={() => setDrawn(true)} />
      )}
    </ShareScreen>
  );
}

interface JarCardProps {
  jar: Jar;
  notes: JarNote[];
  keepsakes: KeepsakeKind[];
  owner: string | null;
  width: number;
  onDrawn: () => void;
}

function JarCard({ jar, notes, keepsakes, owner, width, onDrawn }: JarCardProps) {
  const size = useMemo(() => ({ width: width - 34, height: width * 0.86 }), [width]);
  // Undefined until the name has been written out for the tag.
  const [name, setName] = useState<{ of: string | null; picture: TexImageSource | null }>();
  const [picture, setPicture] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (!name || name.of !== owner) return;
    let current = true;
    drawPortrait({
      looks: noteLooks(notes),
      year: jar.year,
      name: name.picture,
      keepsakes,
      ...size,
      scale: Math.max(3, PixelRatio.get()),
    })
      .then((uri) => {
        if (current) setPicture(uri);
        else deleteTemporary(uri);
      })
      .catch((error) => {
        console.warn('The jar could not be drawn for sharing', error);
        if (current) setUnavailable(true);
        if (current) onDrawn();
      });
    return () => {
      current = false;
    };
    // The jar does not change while it is being shared.
  }, [name, owner, size]);
  useEffect(() => () => deleteTemporary(picture), [picture]);

  return (
    <CardPaper width={width} fill={colors.bg}>
      <NamePicture name={owner} onReady={(written) => setName({ of: owner, picture: written })} />
      <Text variant="voice" style={styles.title}>
        {jar.is_completed ? `My ${jar.year}, in a jar` : `My ${jar.year} so far`}
      </Text>
      <View style={[styles.jar, size]}>
        {picture && (
          <Image source={{ uri: picture }} style={size} onLoad={onDrawn} accessibilityLabel={`Your ${jar.year} jar`} />
        )}
        {unavailable && <JarStill count={notes.length} height={size.height} keepsakes={keepsakes} />}
      </View>
      <Text variant="note" style={styles.count}>
        {notes.length} happy {notes.length === 1 ? 'moment' : 'moments'}
      </Text>
    </CardPaper>
  );
}

const styles = StyleSheet.create({
  title: { textAlign: 'center', marginTop: 14 },
  jar: { alignSelf: 'center', alignItems: 'center' },
  count: { textAlign: 'center', fontSize: 21, marginTop: 4, marginBottom: 8 },
});
