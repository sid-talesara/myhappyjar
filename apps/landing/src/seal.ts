/** The wax seal of a finished year, in two halves so that it can break. The app draws the same one. */
import { penStroke, washShape } from './ui';

function pool(): number[] {
  const points: number[] = [];
  for (let i = 0; i <= 14; i++) {
    const angle = ((i % 14) / 14) * Math.PI * 2;
    const reach = 42 * (1 + 0.075 * Math.sin(angle * 3 + 2) + 0.05 * Math.sin(angle * 5 + 4));
    points.push(50 + Math.cos(angle) * reach, 50 + Math.sin(angle) * reach);
  }
  return points;
}

export function sealHalves(): string {
  const edge = pool();
  const ring = Array.from({ length: 13 }, (_, i) => (i / 12) * Math.PI * 2 + 0.4).flatMap((angle) => [
    50 + Math.cos(angle) * 28,
    50 + Math.sin(angle) * 28,
  ]);
  const heart = [50, 64, 40, 53, 40, 44, 46, 42, 50, 47, 50, 47, 54, 42, 60, 44, 60, 53, 50, 64];
  const drawn = (
    [
      [washShape(edge, 3), '#C4573A'],
      [washShape(ring, 3), '#A8432B'],
      [penStroke(ring, { width: 2, seed: 7, closed: true }), '#7E2D1B'],
      [washShape(heart, 2), '#F3C9A9'],
      [penStroke([18, 40, 25, 27, 37, 18], { width: 3.4, seed: 9 }), '#F0A284'],
      [penStroke(edge, { width: 2.2, seed: 4, closed: true }), '#5E2114'],
    ] as const
  )
    .map(([d, fill]) => `<path d="${d}" fill="${fill}"/>`)
    .join('');
  return ['left', 'right'].map((side) => `<svg class="${side}" viewBox="0 0 100 100">${drawn}</svg>`).join('');
}
