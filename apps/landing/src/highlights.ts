/** What the app is like, below the jar. Things to look at and wonder about, not to try out. */
import type { NoteColorEnum } from './core';
import { foldedShape } from './sketch';
import { penStroke, washShape } from './ui';

const CLOUD = [
  20, 47, 8, 45, 7, 32, 20, 25, 25, 11, 40, 8, 54, 19, 70, 16, 77, 28, 87, 34, 84, 46, 73, 47, 46, 49, 20, 47,
];

const find = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

export function highlights() {
  document.querySelectorAll<HTMLElement>('[data-fold]').forEach((element) => {
    element.innerHTML = foldedShape(element.dataset.fold as NoteColorEnum);
  });
  string();
  chalkCircle();
  arrivals();
}

/** The string on the jar, sagging a little. */
function string() {
  const sag = Array.from({ length: 15 }, (_, i) => [(330 * i) / 14, 6 + 88 * (i / 14) * (1 - i / 14)]);
  find('.twine').innerHTML = ['#A87850', '#CC9E6B']
    .map((color, i) => `<path fill="${color}" d="${penStroke(sag.flatMap(([x, y]) => [x, y + i * 2.6]), { width: 2.8, seed: 4 + i * 3 })}"/>`)
    .join('');
}

/** The chalk circle around the jar, and the cloud that can't get in. */
function chalkCircle() {
  const line = Array.from({ length: 61 }, (_, i) => {
    const angle = -Math.PI / 2 + (i / 60) * Math.PI * 2.03;
    const reach = 1 + 0.018 * Math.sin(angle * 3) + 0.012 * (i / 60);
    return `${(200 + Math.cos(angle) * 172 * reach).toFixed(1)} ${(210 + Math.sin(angle) * 196 * reach).toFixed(1)}`;
  }).join('L');
  find('.circle svg').innerHTML =
    `<path class="chalk" pathLength="1" d="M${line}"/>` +
    `<g class="cloud"><path d="${washShape(CLOUD, 4)}" fill="#3A2F26"/>` +
    `<path d="${penStroke(CLOUD, { width: 2.4, seed: 4, closed: true })}" fill="#F5EAD6"/>` +
    '<circle cx="34" cy="30" r="2.2"/><circle cx="53" cy="30" r="2.2"/><path class="mouth" d="M38 41q5-5 10 0"/></g>';
}

/** Headlines are written, and the circle is drawn, once they are on screen. */
function arrivals() {
  const arriving = new IntersectionObserver(
    (entries) =>
      entries.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        target.classList.add('seen');
        arriving.unobserve(target);
      }),
    { threshold: 0.35 },
  );
  document.querySelectorAll('[data-arrives]').forEach((element) => arriving.observe(element));
}
