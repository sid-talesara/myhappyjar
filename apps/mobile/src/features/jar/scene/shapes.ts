/**
 * The small folded shape each mood becomes. They are drawn once, by the same pen as the jar,
 * into a picture that every note in the jar is then stamped from.
 */
import { NOTE_COLORS, type NoteColorEnum } from '@myhappyjar/core';
import type { GL } from './gl';
import { round, type Ink, type Pen, type Point } from './ink';

interface FoldedShape {
  /** Paper color, and the deeper tone where a facet turns from the light. */
  paper: string;
  shade: string;
  outline: Point[];
  /** Facets, and how deep each is toned, from 0 to 1. */
  facets: { area: Point[]; tone: number }[];
  creases: Point[][];
}

const pairs = (flat: number[]): Point[] =>
  Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]);

const FULL = Math.PI * 2;
const around = (angle: number, reach: number): Point => [Math.cos(angle) * reach, Math.sin(angle) * reach];

function star(): Pick<FoldedShape, 'outline' | 'facets' | 'creases'> {
  const reach = (angle: number) => {
    const point = angle + FULL / 4;
    return 0.78 + 0.22 * Math.cos(5 * point) + 0.03 * Math.cos(10 * point);
  };
  const tips = [0, 1, 2, 3, 4].map((i) => (i * FULL) / 5 - FULL / 4);
  return {
    outline: Array.from({ length: 40 }, (_, i) => around((i / 40) * FULL, reach((i / 40) * FULL))),
    facets: tips.map((tip, i) => ({
      area: [
        [0, 0],
        ...[0, 0.25, 0.5, 0.75, 1].map((t) => around(tip + (t * FULL) / 10, reach(tip + (t * FULL) / 10))),
      ],
      tone: i % 2 ? 0.38 : 0.62,
    })) as FoldedShape['facets'],
    creases: tips.map((tip) => [around(tip - FULL / 10, 0.57), around(tip - FULL / 10, 0.33), around(tip, 0.28)]),
  };
}

function heart(): Pick<FoldedShape, 'outline' | 'facets' | 'creases'> {
  const outline = Array.from({ length: 30 }, (_, i): Point => {
    const t = (i / 30) * FULL;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return [x / 17, 0.02 - y / 17];
  });
  return {
    outline,
    facets: [
      { area: pairs([0, -0.28, 0.35, -0.8, 1, -0.7, 1, 0.1, 0, 1]), tone: 0.36 },
      { area: pairs([0.52, 0.42, 0.56, 0.2, 0.78, 0.06, 1, 0.1, 0.6, 0.7]), tone: 0.5 },
    ],
    // One small fold to the side. A line down the middle would make it a broken heart.
    creases: [pairs([0.52, 0.42, 0.56, 0.2, 0.78, 0.06])],
  };
}

function moon(): Pick<FoldedShape, 'outline' | 'facets' | 'creases'> {
  const outline: Point[] = [];
  for (let i = 0; i <= 18; i++) {
    const [x, y] = around(-FULL * (0.2 + (i / 18) * 0.62), 0.92);
    outline.push([x + 0.14, y]);
  }
  for (let i = 1; i < 10; i++) {
    const [x, y] = around(FULL * (0.235 + (i / 10) * 0.53), 0.6);
    outline.push([x + 0.42, y + 0.05]);
  }
  return {
    outline,
    facets: [{ area: pairs([-1, -0.12, -0.1, -0.02, 0.1, 0.5, 0.8, 0.7, 0.2, 1.1, -0.9, 0.8]), tone: 0.55 }],
    creases: [
      pairs([-0.74, -0.12, -0.45, -0.02, -0.2, 0]),
      pairs([-0.44, 0.68, -0.22, 0.52, -0.06, 0.42]),
      pairs([-0.36, -0.74, -0.18, -0.54, -0.04, -0.4]),
    ],
  };
}

export const SHAPES: Record<NoteColorEnum, FoldedShape> = {
  // Joyful
  cream: { paper: '#F6DF85', shade: '#E8BC48', ...star() },
  // Cozy: a small house
  ecru: {
    paper: '#F3CEAF',
    shade: '#DE9F72',
    outline: pairs([
      0, -0.88, 0.46, -0.48, 0.88, -0.06, 0.84, 0.04, 0.7, 0.06, 0.7, 0.44, 0.67, 0.78, 0, 0.8, -0.67, 0.78, -0.7, 0.44,
      -0.7, 0.06, -0.84, 0.04, -0.88, -0.06, -0.46, -0.48,
    ]),
    facets: [
      { area: pairs([0, -1, 1, -0.05, 0.7, 0.06, -0.7, 0.06, -1, -0.05]), tone: 0.6 },
      { area: pairs([0.2, 0.06, 0.8, 0.06, 0.8, 0.9, 0.2, 0.9]), tone: 0.28 },
    ],
    creases: [
      pairs([-0.72, 0.07, 0, 0.05, 0.72, 0.07]),
      pairs([-0.2, 0.78, -0.2, 0.42, 0, 0.32, 0.2, 0.42, 0.2, 0.78]),
    ],
  },
  // Loved
  terracotta: { paper: '#F4B3AF', shade: '#DD7F80', ...heart() },
  // Calm: a leaf
  honey: {
    paper: '#B4E0BF',
    shade: '#78BD90',
    outline: pairs([
      0, -1, 0.32, -0.7, 0.62, -0.28, 0.66, 0.18, 0.42, 0.62, 0.05, 0.88, -0.05, 0.88, -0.42, 0.62, -0.66, 0.18, -0.62,
      -0.28, -0.32, -0.7,
    ]),
    facets: [{ area: pairs([0, -1.1, 0.8, -0.8, 0.9, 0.3, 0.5, 1, 0, 1]), tone: 0.5 }],
    creases: [
      pairs([0, -0.84, 0.02, 0, 0, 1.06]),
      pairs([0.02, -0.2, 0.26, -0.32, 0.46, -0.36]),
      pairs([0.02, 0.2, 0.28, 0.06, 0.5, 0.02]),
      pairs([0, 0, -0.26, -0.14, -0.48, -0.18]),
      pairs([0, 0.42, -0.24, 0.27, -0.46, 0.21]),
    ],
  },
  // Hopeful: a paper boat
  dusk: {
    paper: '#B5D3F4',
    shade: '#78A8DF',
    outline: pairs([
      -1.02, 0, -0.62, 0, -0.36, 0, -0.18, -0.42, 0, -0.84, 0.18, -0.42, 0.36, 0, 0.62, 0, 1.02, 0, 0.84, 0.36, 0.6,
      0.7, 0, 0.72, -0.6, 0.7, -0.84, 0.36,
    ]),
    facets: [
      { area: pairs([0, -0.95, 0.2, -0.42, 0.42, 0, 0, 0.02]), tone: 0.62 },
      { area: pairs([1.1, 0, 0, 0.02, 0.45, 0.8, 0.8, 0.8]), tone: 0.55 },
      { area: pairs([-1.1, 0, 0, 0.02, -0.45, 0.8, -0.8, 0.8]), tone: 0.12 },
    ],
    creases: [
      pairs([-0.36, 0, 0, 0.03, 0.36, 0]),
      pairs([0, -0.7, 0, -0.3, 0, 0.02]),
      pairs([0, 0.05, -0.22, 0.38, -0.42, 0.66]),
      pairs([0, 0.05, 0.22, 0.38, 0.42, 0.66]),
    ],
  },
  // Dreamy
  rose: { paper: '#CFB6F1', shade: '#A07FD6', ...moon() },
};

/** Where a mood's shape is in the picture. */
export const shapeIndex = (color: NoteColorEnum) => NOTE_COLORS.indexOf(color);
export const SHAPE_COUNT = NOTE_COLORS.length;
/** How much of a cell a shape's radius takes up, leaving room for the ink around it. */
export const CELL_REACH = 1.22;

const CELL = 256;
const INK: Ink = [0.17, 0.137, 0.1, 1];

const inkFrom = (hex: string, alpha: number): Ink => {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255, alpha];
};

/** Draws the six shapes side by side into a texture. */
export function drawShapes(gl: GL, pen: Pen): WebGLTexture {
  const width = CELL * SHAPE_COUNT;
  const texture = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, CELL, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  // Drawn at several samples a pixel, then brought down into the texture.
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
  const drawing = gl.createFramebuffer();
  const buffer = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, width, CELL);
  const screen = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null;
  gl.bindFramebuffer(gl.FRAMEBUFFER, drawing);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, buffer);

  gl.viewport(0, 0, width, CELL);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  pen.begin(width, CELL, 1, 0);
  NOTE_COLORS.forEach((color, index) => {
    const { paper, shade, outline, facets, creases } = SHAPES[color];
    const unit = CELL / 2 / CELL_REACH;
    const place = (points: Point[]): Point[] =>
      points.map(([x, y]) => [CELL * (index + 0.5) + x * unit, CELL / 2 + y * unit]);
    const edge = round(place(outline));
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    pen.fillShape(edge, inkFrom(paper, 1));
    pen.flush();
    // From here color only lands where there is paper.
    gl.blendFunc(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (const { area, tone } of facets) pen.fillShape(place(area), inkFrom(shade, tone));
    pen.stroke(
      place([
        [-0.48, -0.3],
        [-0.36, -0.4],
        [-0.2, -0.44],
      ]),
      { width: 13, ink: [1, 1, 1, 0.55], seed: index + 1 },
    );
    pen.flush();
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const [i, crease] of creases.entries()) {
      pen.stroke(place(crease), { width: 4.6, ink: INK, seed: index * 7 + i, stray: 1.6 });
    }
    pen.stroke([...edge, edge[0], edge[1], edge[2]], { width: 9, ink: INK, seed: index + 31, stray: 2 });
    pen.flush();
  });

  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, drawing);
  gl.blitFramebuffer(0, 0, width, CELL, 0, 0, width, CELL, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, screen);
  gl.deleteFramebuffer(drawing);
  gl.deleteFramebuffer(target);
  gl.deleteRenderbuffer(buffer);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.generateMipmap(gl.TEXTURE_2D);
  return texture;
}
