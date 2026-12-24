import type { KeepsakeKind } from '@myhappyjar/core';
import type { DrawingName } from '@myhappyjar/ui';

interface KeepsakeLook {
  drawing: DrawingName;
  tint: string;
  name: string;
  /** What it stands for, under its drawing. */
  label: string;
  /** Said by the jar when it is earned. */
  greeting: string;
  meaning: string;
}

/** Small things that hang on a jar's string. None is ever lost, and none is about days missed. */
export const KEEPSAKES: Record<KeepsakeKind, KeepsakeLook> = {
  first: {
    drawing: 'acorn',
    tint: '#DBA05F',
    name: 'The acorn',
    label: 'First moment',
    greeting: 'Your first happy\nmoment.',
    meaning: 'An acorn for the string on your jar. Big things start this small.',
  },
  fifty: {
    drawing: 'bell',
    tint: '#EDC45C',
    name: 'The bell',
    label: '50 moments',
    greeting: 'Fifty happy\nmoments.',
    meaning: 'A little bell for your jar, one ring for all fifty.',
  },
  hundred: {
    drawing: 'lantern',
    tint: '#FBE39A',
    name: 'The lantern',
    label: '100 moments',
    greeting: 'A hundred happy\nmoments.',
    meaning: 'A lantern for your jar. That is a lot of light to keep in one place.',
  },
  year: {
    drawing: 'seal',
    tint: '#C9583B',
    name: 'The wax seal',
    label: 'Full year',
    greeting: 'Your year\nis complete.',
    meaning: 'A wax seal for a finished jar. It is yours to open and read now.',
  },
};
