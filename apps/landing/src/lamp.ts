/**
 * The first screen: a lamp to switch on, and under it a jar that won't open. The page hints at
 * the app and leaves the doing to the app, so writing, folding and dropping don't belong here.
 */
import { clamp01, easeInOut } from '@scene/math';
import type { SceneView } from '@scene/JarScene';
import type { NoteColorEnum } from './core';
import { createPainter, lookOf, YEAR } from './jar';

/** A few papers at the bottom. What they are is not explained. */
const INSIDE: NoteColorEnum[] = ['cream', 'dusk', 'terracotta', 'rose', 'honey', 'ecru', 'cream', 'terracotta', 'dusk'];
const REFUSALS = ['Not yet.', 'Nice try.', 'It’s stubborn.', 'January 1. Promise.'];
/** Seconds the room takes to turn from lamplight to day. */
const DAWN = 1.5;
const SPIN = -0.12;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function lamp(still: boolean) {
  const stage = document.querySelector<HTMLElement>('.visit')!;
  const find = <T extends Element = HTMLElement>(selector: string) => stage.querySelector<T>(selector)!;
  const canvas = find<HTMLCanvasElement>('canvas');
  const painter = createPainter(canvas);
  if (!painter) {
    stage.classList.add('no-jar');
    return;
  }
  const { scene } = painter;
  const line = find('.line');
  const jar = find<HTMLButtonElement>('.shut');
  const dark = find('.dark');
  const cord = find<HTMLButtonElement>('.cord');

  const say = (words: string) => {
    const written = document.createElement('span');
    written.textContent = words;
    line.replaceChildren(written);
  };

  // --- The lamp

  let lit = false;
  const lightUp = async () => {
    if (lit) return;
    lit = true;
    // An old bulb: it catches, fails, and then comes on.
    dark.animate(
      still
        ? [{ opacity: 0.9 }, { opacity: 0 }]
        : [0.9, 0.4, 0.85, 0.25, 0.55, 0].map((opacity, i) => ({ opacity, offset: [0, 0.05, 0.14, 0.2, 0.28, 1][i] })),
      { duration: still ? 400 : 1200, delay: still ? 0 : 120, fill: 'forwards' },
    );
    await wait(still ? 100 : 700);
    stage.dataset.part = 'lit';
    say('Closed until January 1.');
    jar.focus({ preventScroll: true });
  };
  pullable(cord, lightUp);

  // --- The jar that won't open

  let tries = 0;
  /** How hard the jar is still rocking from the last push. */
  let rocking = 0;
  jar.addEventListener('click', () => {
    say(REFUSALS[Math.min(tries, REFUSALS.length - 1)]);
    tries += 1;
    if (!still) rocking = 1;
  });

  // --- Every frame

  let last = 0;
  let frame = 0;
  let clock = 0;
  let day = 0;
  const tick = (now: number) => {
    const elapsed = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    clock += elapsed;
    if (stage.dataset.part === 'lit') day = still ? 1 : clamp01(day + elapsed / DAWN);
    rocking *= Math.exp(-elapsed * 2.6);
    if (rocking < 0.01) rocking = 0;
    const sway = rocking * Math.sin(clock * 21);
    const dusk = 1 - easeInOut(day);
    stage.style.setProperty('--dusk', dusk.toFixed(3));
    stage.classList.toggle('day', dusk < 0.5);
    canvas.style.rotate = `${(sway * 2.2).toFixed(2)}deg`;

    const width = stage.clientWidth;
    const height = stage.clientHeight;
    const view: SceneView = {
      width,
      height,
      layout: {
        centerX: width / 2,
        bottom: height - Math.max(172, height * 0.22),
        height: Math.min(height * 0.46, width * 0.95),
      },
      spin: SPIN,
      tilt: 0,
      dusk,
      lean: sway * 0.7,
      // Now and then the light crosses the glass.
      gleam: still ? 0 : Math.sin(clock * 0.5) * 0.6,
    };
    painter.paint(view);
    frame = requestAnimationFrame(tick);
  };
  // The jar rests while it can't be seen.
  new IntersectionObserver(([{ isIntersecting }]) => {
    cancelAnimationFrame(frame);
    if (!isIntersecting) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }).observe(stage);

  scene.setYear(YEAR);
  scene.setNotes(INSIDE.map(lookOf));
}

/** The lamp's cord: pull it down and let go, or press it. */
function pullable(cord: HTMLButtonElement, onPull: () => void) {
  const PULLED = 40;
  let from: number | null = null;
  let pulled = 0;
  const hang = (by: number) => cord.style.setProperty('--pull', `${by}px`);
  cord.addEventListener('pointerdown', (event) => {
    from = event.clientY;
    pulled = 0;
    cord.classList.add('held');
    cord.setPointerCapture(event.pointerId);
  });
  cord.addEventListener('pointermove', (event) => {
    if (from === null) return;
    // It gives easily at first, then goes tight.
    const down = Math.max(0, event.clientY - from);
    pulled = 90 * (1 - Math.exp(-down / 70));
    hang(pulled);
  });
  const release = (event: PointerEvent) => {
    if (from === null) return;
    from = null;
    cord.classList.remove('held');
    const isTap = pulled < 4 && event.type === 'pointerup';
    if (isTap) hang(PULLED + 10);
    setTimeout(() => hang(0), isTap ? 170 : 0);
    if (isTap || pulled > PULLED) onPull();
  };
  cord.addEventListener('pointerup', release);
  cord.addEventListener('pointercancel', release);
  cord.addEventListener('click', (event) => event.detail === 0 && onPull());
}
