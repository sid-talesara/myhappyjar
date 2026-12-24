import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ShareNoteScreen } from '../../../src/features/sharing';

export default function ShareNoteRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ShareNoteScreen noteId={Number(id)} />;
}
