/**
 * My Happy Jar — Color Tokens
 * Source: DESIGN_PRINCIPLES.md §3 Color Palette
 * Eight colors maximum. No pure white. No pure black. No neons.
 */

export const colors = {
  // Surface roles
  bg: '#F5F0E8',       // Linen — app background, page base
  paper: '#EDE6D6',    // Cream — note cards, sheets, drawer surfaces
  paperAlt: '#E2D5BF', // Manila — alternate note color, subtle differentiation

  // Text roles
  ink: '#2C231A',      // Sepia Dark — primary text, headings
  inkMuted: '#7A6E64', // Warm Gray — captions, metadata, secondary text

  // Accent roles
  accentWarm: '#C4673A', // Terracotta — primary CTA, active state, streak highlights
  accentSoft: '#D4965A', // Honey — hover states, supporting warmth, progress fill
  accentCool: '#5A7A8C', // Dusk Blue — muted contrast accent, accessibility pairing

  // Paper colors, from the May 2026 designs. The keys are what the database stores and
  // predate this palette, so some no longer describe the color. People see them as
  // moods, named in the app's add-note/moods.ts. Ink is above 9:1 on all six.
  noteColors: {
    cream: '#F5E6A3',
    ecru: '#F2D8C4',
    terracotta: '#F2C4C4',
    honey: '#C4E8D0',
    dusk: '#C4D9F2',
    rose: '#D8C4F2',
  },
  // The colored pencil that goes with each paper. For shading only, never behind small text alone.
  notePencils: {
    cream: '#E2BE4A',
    ecru: '#DFA982',
    terracotta: '#DE9090',
    honey: '#84C79C',
    dusk: '#86ADDA',
    rose: '#AE8EDC',
  },
} as const;

export type Colors = typeof colors;
