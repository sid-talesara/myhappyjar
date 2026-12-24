/** The first screen: write one good thing, choose how it felt, and watch it fold into the jar. */
import { clamp01 } from '@scene/math';
import { BEATS } from '@scene/ritual';
import { NOTE_COLORS, type NoteColorEnum } from './core';
import { keepsakesFor, lookOf, PageJar, SAMPLE_YEAR } from './jar';
import { foldedShape } from './sketch';
import { colors, penStroke, scribble } from './ui';

const ALREADY_IN = 155;
const SWEEP_SECONDS = 1.8;
const STIRS_EVERY_MS = 14_000;
/** The page that folds, in points. Its shape is the app's. */
const PAGE = { width: 440, height: 233, density: 2 };

function drawPage(mood: NoteColorEnum, text: string): HTMLCanvasElement {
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
  let size = 33;
  let rows = 4;
  for (; ; size -= 4, rows += 1) {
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

export function today(still: boolean) {
  const hero = document.querySelector<HTMLElement>('.today')!;
  const form = hero.querySelector('form')!;
  const paper = form.querySelector<HTMLElement>('.paper')!;
  const text = form.querySelector('textarea')!;
  const moods = form.querySelector<HTMLElement>('.moods')!;
  const kept = hero.querySelector<HTMLElement>('.kept')!;
  const slot = hero.querySelector<HTMLElement>('.slot')!;

  moods.querySelectorAll('label').forEach((label) => {
    const input = label.querySelector('input')!;
    label.insertAdjacentHTML('afterbegin', foldedShape(input.value as NoteColorEnum));
  });
  const mood = () => (form.elements.namedItem('mood') as RadioNodeList).value as NoteColorEnum;
  const wearMood = () => {
    document.documentElement.style.setProperty('--paper', colors.noteColors[mood()]);
    document.documentElement.style.setProperty('--pencil', colors.notePencils[mood()]);
  };
  form.addEventListener('change', wearMood);
  wearMood();

  const inside = SAMPLE_YEAR.slice(0, ALREADY_IN);
  const jar = PageJar.create(hero.querySelector('canvas')!, slot.querySelector('img')!);
  const show = (without: number[] = []) => {
    jar?.scene.setNotes(inside.map(lookOf), without);
    jar?.scene.setKeepsakes(keepsakesFor(inside.length));
  };
  show();
  jar?.paint();
  jar?.turnedBy(slot, !still);

  let busy = false;
  // Light crosses the glass when the page opens, and now and then after that.
  const sweep = () => {
    if (!jar || busy || document.hidden || hero.getBoundingClientRect().bottom < 0) return;
    const began = performance.now();
    const step = (now: number) => {
      if (busy) return;
      const t = clamp01((now - began) / 1000 / SWEEP_SECONDS);
      const swing = Math.sin(t * Math.PI);
      jar.view = { gleam: -swing * 1.1, lean: swing * Math.sin(t * 9) * 0.12 };
      jar.paint();
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (!still) {
    sweep();
    setInterval(sweep, STIRS_EVERY_MS);
  }

  const settle = () => {
    busy = false;
    hero.classList.remove('folding');
    hero.classList.add('has-kept');
    form.hidden = true;
    kept.hidden = false;
    kept.querySelector('h2')!.focus({ preventScroll: true });
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    text.blur();
    const chosen = mood();
    const words = text.value.trim() || text.placeholder;
    text.value = words;
    inside.push(chosen);
    const index = inside.length - 1;
    if (!jar || still) {
      show();
      jar?.paint();
      settle();
      return;
    }

    await document.fonts.load('33px Hand', words);
    // The whole screen is needed, from its top.
    if (Math.abs(hero.getBoundingClientRect().top) > 4) {
      hero.scrollIntoView({ behavior: 'smooth' });
      await new Promise((resolve) => setTimeout(resolve, 450));
    }
    const { scene } = jar;
    const [page, home] = [paper.getBoundingClientRect(), hero.getBoundingClientRect()];
    show([index]);
    scene.setWriting(drawPage(chosen, words));
    scene.startRitual({
      index,
      look: lookOf(chosen),
      from: { x: page.left - home.left, y: page.top - home.top, width: page.width, height: page.height },
    });
    hero.classList.add('folding');

    let time = 0;
    let last = performance.now();
    const step = (now: number) => {
      // A slow frame stretches the moment a little rather than skipping part of it.
      time = Math.min(BEATS.end, time + Math.min(0.05, Math.max(0, now - last) / 1000));
      last = now;
      scene.setRitualTime(time);
      const dusk = clamp01(Math.min((time - 0.1) / 0.6, (BEATS.end - time) / 0.7));
      hero.style.setProperty('--dusk', String(dusk));
      jar.view = { redraw: Math.floor(time * 4.5) % 3 };
      jar.paint();
      if (time < BEATS.end) {
        requestAnimationFrame(step);
        return;
      }
      scene.endRitual();
      show();
      jar.view = {};
      jar.paint();
      settle();
    };
    requestAnimationFrame(step);
  });

  kept.querySelector('.another')!.addEventListener('click', () => {
    kept.hidden = true;
    form.hidden = false;
    hero.classList.remove('has-kept');
    text.value = '';
    // Suggests a different feeling each time.
    const next = NOTE_COLORS[(NOTE_COLORS.indexOf(mood()) + 1) % NOTE_COLORS.length];
    form.querySelector<HTMLInputElement>(`input[value="${next}"]`)!.checked = true;
    wearMood();
    text.focus({ preventScroll: true });
  });
}
