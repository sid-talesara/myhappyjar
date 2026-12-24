import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { KEEPSAKE_KINDS } from '@myhappyjar/core';
import { KeepsakeArrival } from '../src/features/keepsakes';

export default function KeepsakeRoute() {
  const params = useLocalSearchParams<{ year: string; kind: string }>();
  const kind = KEEPSAKE_KINDS.find((known) => known === params.kind);
  if (!kind) return <Redirect href="/keepsakes" />;
  return <KeepsakeArrival year={Number(params.year)} kind={kind} />;
}
