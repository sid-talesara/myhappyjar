type Color = readonly [number, number, number];

/** What a film does to a picture. Colors run from 0 to 1. */
export interface Film {
  name: string;
  /** 0 is black and white, 1 leaves color alone. */
  saturation: number;
  contrast: number;
  /** Per channel: below 1 lifts its middle tones, above 1 lowers them. */
  gamma: Color;
  /** What black and white turn into. Lifting the shadows is what makes a print look faded. */
  shadows: Color;
  highlights: Color;
  /** How much the corners darken. */
  vignette: number;
  grain: number;
}

export const FILMS: readonly Film[] = [
  {
    name: 'Plain',
    saturation: 1,
    contrast: 1,
    gamma: [1, 1, 1],
    shadows: [0, 0, 0],
    highlights: [1, 1, 1],
    vignette: 0,
    grain: 0,
  },
  {
    name: 'Faded',
    saturation: 0.72,
    contrast: 0.94,
    gamma: [0.94, 0.98, 1.02],
    shadows: [0.15, 0.13, 0.13],
    highlights: [0.98, 0.95, 0.88],
    vignette: 0.1,
    grain: 0.05,
  },
  {
    name: 'Golden',
    saturation: 0.92,
    contrast: 1.04,
    gamma: [0.84, 0.98, 1.2],
    shadows: [0.09, 0.045, 0.035],
    highlights: [1, 0.955, 0.82],
    vignette: 0.24,
    grain: 0.04,
  },
  {
    name: 'Seaside',
    saturation: 0.76,
    contrast: 0.98,
    gamma: [1.12, 0.94, 0.9],
    shadows: [0.045, 0.11, 0.14],
    highlights: [0.97, 0.98, 0.91],
    vignette: 0.16,
    grain: 0.04,
  },
  {
    name: 'Sepia',
    saturation: 0.1,
    contrast: 1,
    gamma: [0.82, 1, 1.24],
    shadows: [0.13, 0.085, 0.06],
    highlights: [0.98, 0.93, 0.82],
    vignette: 0.24,
    grain: 0.06,
  },
  {
    name: 'Black and white',
    saturation: 0,
    contrast: 1.14,
    gamma: [1, 1, 1],
    shadows: [0.065, 0.06, 0.055],
    highlights: [0.97, 0.96, 0.93],
    vignette: 0.18,
    grain: 0.075,
  },
];

export const PLAIN = 0;

/** The films go round: after the last comes the first. */
export const filmAt = (index: number) => ((index % FILMS.length) + FILMS.length) % FILMS.length;
