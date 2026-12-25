/** A picture of the visitor's note, for the jar's scene to put on the paper that folds. */
import type { NoteColorEnum } from './core';
import { colors, penStroke, scribble } from './ui';

/** The page that folds, in points. Its shape is the app's. */
const PAGE = { width: 440, height: 233, density: 2 };

export function drawPage(mood: NoteColorEnum, text: string): HTMLCanvasElement {
  const { width, height, density } = PAGE;
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: width * density, height: height * density });
  const pen = canvas.getContext('2d')!;
  pen.scale(density, density);
  pen.fillStyle = colors.noteColors[mood];
  pen.fillRect(0, 0, width, height);
  pen.save();
  Object.assign(pen, { globalAlpha: 0.24, strokeStyle: colors.notePencils[mood], lineWidth: 9 });
  pen.lineCap = pen.lineJoin = 'round';
  pen.stroke(new Path2D(scribble(width, height, 3)));
  pen.restore();

  // Smaller writing when there is more to fit.
  let lines: string[] = [];
  let rows = 4;
  for (let size = 33; ; size -= 4, rows += 1) {
    pen.font = `${size}px Hand, cursive`;
    lines = [''];
    for (const word of text.split(/\s+/)) {
      const longer = `${lines[lines.length - 1]} ${word}`.trim();
      if (pen.measureText(longer).width > width - 50 && lines[lines.length - 1]) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
    if (lines.length <= rows || size <= 21) break;
  }
  const row = (height - 36) / rows;
  for (let i = 0; i < rows; i++) {
    const y = 14 + row * (i + 1);
    pen.fillStyle = 'rgba(44, 35, 26, 0.2)';
    pen.fill(new Path2D(penStroke([22, y, width / 2, y + 1, width - 22, y - 0.5], { width: 1.4, seed: i + 1 })));
    pen.fillStyle = colors.ink;
    pen.fillText(lines[i] ?? '', 25, y - 9);
  }
  return canvas;
}
