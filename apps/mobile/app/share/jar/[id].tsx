import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ShareJarScreen } from '../../../src/features/sharing';

export default function ShareJarRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ShareJarScreen jarId={Number(id)} />;
}
