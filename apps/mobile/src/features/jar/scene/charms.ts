/** The keepsakes on the jar's string, taken from the same drawings the rest of the app shows. */
import type { KeepsakeKind } from '@myhappyjar/core';
import { drawings, smooth, type Drawing } from '@myhappyjar/ui';
import { KEEPSAKES } from '../../keepsakes/keepsakes';
import type { Charm } from './drawing';
import type { Ink, Point } from './ink';

/** The year's own keepsake is a seal on the lid. The others hang on the string. */
export type HangingKind = Exclude<KeepsakeKind, 'year'>;

/** Where each hangs, in radians from the front. The tag hangs to the right of them. */
export const CHARM_ANGLES: Record<HangingKind, number> = { first: -0.15, fifty: -0.56, hundred: -0.99 };

const inkFrom = (hex: string): Ink => {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255, 1];
};

function prepare(kind: KeepsakeKind): Charm {
  const { drawing, tint } = KEEPSAKES[kind];
  const { grid, ink, wash, accents = [] }: Drawing = drawings[drawing];
  const scaled = (points: readonly number[], closed = false) =>
    smooth(points, 1.1, closed).map(([x, y]): Point => [x / grid, y / grid]);
  return {
    colors: [
      { area: scaled(wash!, true), ink: inkFrom(tint) },
      ...accents.map(({ area, fill }) => ({ area: scaled(area, true), ink: inkFrom(fill) })),
    ],
    lines: ink.map((line) => scaled(line)),
  };
}

const prepared = new Map<KeepsakeKind, Charm>();

export function charmFor(kind: KeepsakeKind): Charm {
  let charm = prepared.get(kind);
  if (!charm) prepared.set(kind, (charm = prepare(kind)));
  return charm;
}
