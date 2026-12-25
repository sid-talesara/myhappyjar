import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { YearScreen } from '../../src/features/shelf';

export default function YearRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <YearScreen jarId={Number(id)} />;
}
