/** Hand-drawn boxes, papers, lines and folded shapes, drawn with the app's own pen. */
import { round } from '@scene/ink';
import { SHAPES } from '@scene/shapes';
import { NOTE_COLORS, type NoteColorEnum } from './core';
import { boxPoints, colors, penStroke, scribble, seedFrom, sheetSides, washShape } from './ui';

const INK = colors.ink;
const path = (d: string, fill: string, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const pencil = (d: string, color: string) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-opacity=".28" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;

function box(w: number, h: number, { fill, line }: DOMStringMap, seed: number) {
  const radius = 11;
  return (
    (fill ? path(washShape(boxPoints(w, h, radius, 2, seed), 3), fill) : '') +
    path(penStroke(boxPoints(w, h, radius, 2, seed + 2), { width: 1.8, seed, closed: true }), line ?? INK)
  );
}

function sheet(w: number, h: number, { fill, scribbled, tidy }: DOMStringMap, seed: number) {
  const sides = sheetSides(w, h, seed);
  const area = washShape(sides.flat(), 6);
  // On a dark table, pencil that runs over the edge of the paper would look like dirt.
  const within = tidy === undefined ? '' : ` style="clip-path:path('${area}')"`;
  return (
    path(area, fill ?? 'var(--paper)', 'transform="translate(1.5 1.5)"') +
    `<g${within}>${pencil(scribble(w, h, seed), scribbled ?? 'var(--pencil)')}</g>` +
    path(sides.map((side, i) => penStroke(side, { width: 1.7, seed: seed + i })).join(''), INK)
  );
}

/** The top of a section: the edge of the next sheet of paper, laid over the one before. */
function edge(w: number, _h: number, { fill, line }: DOMStringMap, seed: number) {
  const points: number[] = [];
  const pieces = Math.max(5, Math.round(w / 150));
  for (let i = 0; i <= pieces; i++) points.push(-8 + ((w + 16) * i) / pieces, 9 + Math.sin(i * 2.1 + seed) * 3.5);
  const top = penStroke(points, { width: 2.4, seed });
  let area = `M-8 24`;
  for (let i = 0; i < points.length; i += 2) area += `L${points[i]} ${points[i + 1]}`;
  return path(`${area}L${w + 8} 24Z`, fill ?? 'currentColor') + path(top, line ?? INK);
}

/** The paper tag that hangs from the jar. */
function tag(w: number, h: number, _wants: DOMStringMap, seed: number) {
  const cut = w * 0.24;
  const corners = [cut, 3, w - cut, 5, w - 3, cut, w - 7, h - 4, 8, h - 2, 3, cut + 6];
  // Each corner twice, so that it stays sharp.
  const points = [];
  for (let i = 0; i <= corners.length; i += 2) {
    const [x, y] = [corners[i % corners.length], corners[(i + 1) % corners.length]];
    points.push(x, y, x, y);
  }
  const hole = Array.from({ length: 11 }, (_, i) => (i / 10) * Math.PI * 2).flatMap((a) => [
    w / 2 + Math.cos(a) * 11,
    30 + Math.sin(a) * 10.5,
  ]);
  return (
    path(washShape(points, 4), '#FBF3E2') +
    path(penStroke(points, { width: 1.8, seed }), INK) +
    path(washShape(hole, 2), '#3A2F26') +
    path(penStroke(hole, { width: 4, seed: 2, closed: true }), '#C4673A')
  );
}

const KINDS = { box, sheet, edge, tag } as const;

/** What each element asked for. Taken off the element, because Tally sends a button's data attributes along with its form. */
const asked = new WeakMap<HTMLElement, DOMStringMap>();

/** Draws behind every element with data-sketch, again whenever its size changes. */
export function drawSketches() {
  const observer = new ResizeObserver((entries) => entries.forEach(({ target }) => draw(target as HTMLElement)));
  document.querySelectorAll<HTMLElement>('[data-sketch]').forEach((element) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'sketch');
    svg.setAttribute('aria-hidden', 'true');
    element.prepend(svg);
    asked.set(element, { ...element.dataset });
    for (const name of ['sketch', 'fill', 'line', 'seed', 'scribbled', 'tidy']) delete element.dataset[name];
    element.classList.add('sketched');
    observer.observe(element);
  });
}

function draw(element: HTMLElement) {
  const { offsetWidth: w, offsetHeight: h } = element;
  if (w < 10 || h < 4) return;
  const svg = element.firstElementChild as SVGElement;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const wants = asked.get(element)!;
  const seed = Number(wants.seed) || seedFrom(element.textContent!.trim().slice(0, 20));
  svg.innerHTML = KINDS[wants.sketch as keyof typeof KINDS](w, h, wants, seed);
}

/** The six folded shapes as symbols, #fold-cream and so on, for <use>. */
export function defineShapes() {
  const size = 100;
  const symbols = NOTE_COLORS.map((mood) => {
    const { paper, shade, outline, facets, creases } = SHAPES[mood];
    const place = (points: readonly (readonly number[])[]) =>
      points.flatMap(([x, y]) => [(x * size) / 2.44 + size / 2, (y * size) / 2.44 + size / 2]);
    const around = round(outline);
    const body = washShape(place(around), 3);
    return (
      `<clipPath id="clip-${mood}"><path d="${body}"/></clipPath>` +
      `<symbol id="fold-${mood}" viewBox="0 0 ${size} ${size}">${path(body, paper)}<g clip-path="url(#clip-${mood})">` +
      facets.map(({ area, tone }) => path(`M${place(area).join(' ')}Z`, shade, `opacity="${tone}"`)).join('') +
      '</g>' +
      creases.map((crease, i) => path(penStroke(place(crease), { width: 2.2, seed: i + 5 }), INK)).join('') +
      path(penStroke(place([...around, around[0]]), { width: 3.6, seed: 3 }), INK) +
      '</symbol>'
    );
  });
  const holder = document.createElement('div');
  holder.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${symbols.join('')}</svg>`;
  document.body.prepend(holder.firstElementChild!);
}

export const foldedShape = (mood: NoteColorEnum) => `<svg class="fold" aria-hidden="true"><use href="#fold-${mood}"/></svg>`;

/** The lamp's cord with its wooden bead, as in the app's introduction. */
export function cordAndBead(cord: HTMLElement) {
  const length = 420;
  const x = 30;
  const bead = boxPoints(26, 32, 13, 1, 4).map((v, i) => (i % 2 ? v + length : v + x - 13));
  cord.innerHTML =
    `<svg width="60" height="${length + 40}" viewBox="0 0 60 ${length + 40}" aria-hidden="true">` +
    path(penStroke([x, 0, x - 1.5, length * 0.4, x + 1, length * 0.8, x, length + 1], { width: 1.8, seed: 3 }), '#CDB795') +
    path(washShape(bead, 3), '#E0A85B') +
    path(penStroke(bead, { width: 2, seed: 5, closed: true }), '#F5E8D1') +
    path(penStroke([x - 7, length + 12, x, length + 15, x + 7, length + 12], { width: 1.2, seed: 6 }), '#7A4E1E') +
    '</svg>';
}
