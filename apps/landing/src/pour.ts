/** The notes that pour out of the opened year, and find their places by mood. One is the visitor's. */
import { clamp01, easeInOut } from '@scene/math';
import { pouringLayout, tally, YEAR_BEATS } from '@features/shelf/yearOpening';
import { NOTE_COLORS, type NoteColorEnum } from './core';
import { chance } from './jar';
import { foldedShape } from './sketch';

export const MOOD_NAMES: Record<NoteColorEnum, string> = {
  cream: 'Joyful',
  ecru: 'Cozy',
  terracotta: 'Loved',
  honey: 'Calm',
  dusk: 'Hopeful',
  rose: 'Dreamy',
};

const SHAPE = 46;
/** The columns stay close together on a wide screen. */
const WIDEST = 620;

interface Poured {
  element: HTMLElement;
  column: number;
  row: number;
  order: number;
  seed: number;
}

export class Pouring {
  readonly own: HTMLButtonElement;
  readonly summary: string;
  private notes: Poured[] = [];
  private names: HTMLElement[] = [];
  private tallest: number;

  constructor(
    private holder: HTMLElement,
    year: NoteColorEnum[],
  ) {
    holder.replaceChildren();
    const moods = tally(
      year.map((color) => ({ color })),
      NOTE_COLORS,
    );
    this.tallest = Math.max(...moods.map(({ shapes }) => shapes));
    const [most, next] = [...moods].sort((a, b) => b.count - a.count);
    this.summary = `Mostly ${MOOD_NAMES[most.color].toLowerCase()}, and often ${MOOD_NAMES[next.color].toLowerCase()}.`;
    this.own = document.createElement('button');
    let order = 0;
    moods.forEach(({ color, count, shapes }, column) => {
      for (let row = 0; row < shapes; row++) {
        // The visitor's note comes to rest on top, where it can be picked up.
        const isOwn = color === year[0] && row === shapes - 1;
        const element = isOwn ? this.own : document.createElement('span');
        element.className = isOwn ? 'poured own' : 'poured';
        element.innerHTML = foldedShape(color);
        holder.append(element);
        this.notes.push({ element, column, row, order: ((order++ * 17) % 43) / 43, seed: column * 50 + row });
      }
      const name = document.createElement('p');
      name.innerHTML = `${MOOD_NAMES[color]}<br><span>${count}</span>`;
      holder.append(name);
      this.names.push(name);
    });
    this.own.type = 'button';
    this.own.disabled = true;
    this.own.setAttribute('aria-label', 'The note you wrote. Unfold it.');
  }

  /** `t` is the time since the seal broke, in seconds. */
  move(stage: { width: number; height: number }, t: number) {
    const { pour, empty, sort } = YEAR_BEATS;
    const band = Math.min(stage.width - 24, WIDEST);
    const left = (stage.width - band) / 2;
    const floor = stage.height * 0.76;
    const step = Math.min(33, (floor - Math.max(190, stage.height * 0.27)) / this.tallest);
    const columnX = (i: number) => left + ((i + 0.5) / NOTE_COLORS.length) * band;
    const jar = pouringLayout(stage);
    const mouth = { x: jar.centerX + jar.height * 0.42, y: stage.height * 0.31 };

    for (const { element, column, row, order, seed } of this.notes) {
      const fall = clamp01((t - pour - order * (empty - pour - 0.5)) / 0.72);
      const landed = Math.min(1, fall / 0.7);
      const hop = fall > 0.7 ? Math.sin(((fall - 0.7) / 0.3) * Math.PI) * 14 : 0;
      const heapX = left + band * (0.04 + 0.92 * chance(seed, 1));
      const heapY = stage.height * (0.6 + 0.2 * chance(seed, 2));
      const x = mouth.x + (heapX - mouth.x) * landed;
      const y = mouth.y + (heapY - mouth.y) * landed * landed - hop;
      const s = easeInOut(clamp01((t - sort - chance(seed, 4) * 0.7) / 0.7));
      const turn =
        (chance(seed, 3) - 0.5) * 70 * fall * (1 - s) + (1 - landed) * 200 + (chance(seed, 5) - 0.5) * 16 * s;
      const toX = x + (columnX(column) - x) * s - SHAPE / 2;
      const toY = y + (floor - row * step - y) * s - Math.sin(s * Math.PI) * 46 - SHAPE / 2;
      element.style.opacity = String(Math.min(1, fall * 10));
      element.style.transform = `translate(${toX.toFixed(1)}px, ${toY.toFixed(1)}px) rotate(${turn.toFixed(1)}deg)`;
    }
    this.names.forEach((name, i) => {
      name.style.opacity = String(clamp01((t - YEAR_BEATS.sorted - i * 0.09) / 0.3));
      name.style.transform = `translate(${columnX(i) - 40}px, ${floor + SHAPE / 2 + 8}px)`;
    });
  }
}
