/** The chalk circle around the jar, and the cloud that can't get in. */
import { penStroke, washShape } from './ui';

const CLOUD = [
  20, 47, 8, 45, 7, 32, 20, 25, 25, 11, 40, 8, 54, 19, 70, 16, 77, 28, 87, 34, 84, 46, 73, 47, 46, 49, 20, 47,
];

export function circle() {
  const svg = document.querySelector<SVGElement>('.circle svg')!;
  const line = Array.from({ length: 61 }, (_, i) => {
    const angle = -Math.PI / 2 + (i / 60) * Math.PI * 2.03;
    const reach = 1 + 0.018 * Math.sin(angle * 3) + 0.012 * (i / 60);
    return `${(200 + Math.cos(angle) * 172 * reach).toFixed(1)} ${(210 + Math.sin(angle) * 196 * reach).toFixed(1)}`;
  }).join('L');
  svg.innerHTML =
    `<path class="chalk" pathLength="1" d="M${line}"/>` +
    `<g class="cloud"><path d="${washShape(CLOUD, 4)}" fill="#3A2F26"/>` +
    `<path d="${penStroke(CLOUD, { width: 2.4, seed: 4, closed: true })}" fill="#F5EAD6"/>` +
    '<circle cx="34" cy="30" r="2.2"/><circle cx="53" cy="30" r="2.2"/><path class="mouth" d="M38 41q5-5 10 0"/></g>';
}
