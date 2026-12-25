/**
 * A taste of the jar, and no more. The visitor lights the lamp, writes one note, folds it and
 * lets it fall in. What the jar does with a year of them is left for the app, so that there is
 * something to be curious about: don't show it here.
 *
 * The movements are the app's own (JarPerformance). Everything that can be dragged can also be
 * tapped, or pressed with a key.
 */
import { JarPerformance, type PerformanceEvent } from '@features/onboarding/performance';
import { stageLayout } from '@scene/JarScene';
import type { JarLayout } from '@scene/ritual';
import type { NoteColorEnum } from './core';
import { createPainter, lookOf, YEAR } from './jar';
import { drawPage } from './paper';
import { foldedShape } from './sketch';
import { colors } from './ui';

/** The part of the visit that is on now. It is also the stage's data-part, which shows what belongs to it. */
type Part = 'light' | 'write' | 'fold' | 'drop' | 'keep' | 'end';

const FOLD_LINES = ['Fold it along the line.', 'Now in from the side.', 'And once more.'];
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function visit(still: boolean) {
  const stage = document.querySelector<HTMLElement>('.visit')!;
  const find = <T extends Element = HTMLElement>(selector: string) => stage.querySelector<T>(selector)!;
  const painter = createPainter(find<HTMLCanvasElement>('canvas'));
  if (!painter) {
    stage.classList.add('no-jar');
    return;
  }
  const { scene } = painter;
  const hand = find<HTMLButtonElement>('.hand');
  const line = find('.line');
  const under = find('.under');
  const dark = find('.dark');
  const cord = find<HTMLButtonElement>('.cord');
  const composer = find<HTMLFormElement>('.composer');
  const paper = find('.composer .paper');
  const text = find<HTMLTextAreaElement>('textarea');
  const usesMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;

  let part: Part = 'light';
  let mood: NoteColorEnum = 'cream';

  // --- Where everything is

  const size = () => ({ width: stage.clientWidth, height: stage.clientHeight });
  /** At the end, between what is said and the waitlist. */
  const homeLayout = ({ width, height }: { width: number; height: number }): JarLayout => ({
    centerX: width / 2,
    bottom: height - Math.max(172, height * 0.22),
    height: Math.min(height * 0.42, width * 0.9),
  });
  const places = () => {
    const now = size();
    return { ...now, home: homeLayout(now), folding: stageLayout(now) };
  };
  const show = new JarPerformance(places(), still, (event) => respond(event));

  // --- Words

  /** Writes a line, a word at a time. */
  const say = (words: string, more = '') => {
    line.replaceChildren(
      ...words.split('\n').map((row) => {
        const holder = document.createElement('span');
        holder.textContent = row;
        return holder;
      }),
    );
    under.textContent = more;
    under.classList.remove('arrive');
    void under.offsetWidth;
    under.classList.add('arrive');
  };

  const begin = (next: Part) => {
    part = next;
    stage.dataset.part = next;
  };
  const focus = (element: HTMLElement) => element.focus({ preventScroll: true });

  // --- The lamp

  const lightUp = async () => {
    if (part !== 'light' || cord.classList.contains('pulled')) return;
    cord.classList.add('pulled');
    // An old bulb: it catches, fails, and then comes on.
    dark.animate(
      still
        ? [{ opacity: 0.9 }, { opacity: 0 }]
        : [0.9, 0.4, 0.85, 0.25, 0.55, 0].map((opacity, i) => ({ opacity, offset: [0, 0.05, 0.14, 0.2, 0.28, 1][i] })),
      { duration: still ? 400 : 1200, delay: still ? 0 : 120, fill: 'forwards' },
    );
    await wait(still ? 100 : 700);
    if (part !== 'light') return;
    show.go('write');
    begin('write');
    say('What made you\nsmile today?');
    if (usesMouse) focus(text);
  };
  pullable(cord, lightUp);

  // --- The note

  composer.querySelectorAll('label.mood').forEach((label) => {
    label.insertAdjacentHTML('afterbegin', foldedShape(label.querySelector('input')!.value as NoteColorEnum));
  });
  const chooseMood = () => {
    mood = (composer.elements.namedItem('mood') as RadioNodeList).value as NoteColorEnum;
    document.documentElement.style.setProperty('--paper', colors.noteColors[mood]);
    document.documentElement.style.setProperty('--pencil', colors.notePencils[mood]);
  };
  composer.addEventListener('change', chooseMood);
  chooseMood();
  text.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    composer.requestSubmit();
  });

  composer.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (part !== 'write') return;
    // Nothing comes to mind: the example goes in.
    text.value = text.value.trim() || text.placeholder;
    text.blur();
    await document.fonts.load('33px Hand', text.value);
    const from = paper.getBoundingClientRect();
    const home = stage.getBoundingClientRect();
    scene.setNotes([lookOf(mood)], [0]);
    scene.setWriting(drawPage(mood, text.value));
    scene.startRitual({
      index: 0,
      look: lookOf(mood),
      from: { x: from.left - home.left, y: from.top - home.top, width: from.width, height: from.height },
      inPlace: true,
    });
    show.go('fold');
    begin('fold');
    creases = 0;
    say(FOLD_LINES[0]);
    hand.setAttribute('aria-label', 'Fold the paper');
    focus(hand);
  });

  // --- Folding, and letting go

  let creases = 0;
  const respond = async (event: PerformanceEvent) => {
    if (event === 'crease-pressed') {
      creases += 1;
      if (creases < 3) say(FOLD_LINES[creases]);
    } else if (event === 'folded') {
      say('And let it fall in.');
      hand.setAttribute('aria-label', 'Drop the note into the jar');
      // The lid lifts by itself, so that the next thing to do is to let go.
      show.go('lid');
      await wait(250);
      show.tap();
    } else if (event === 'lid-off') {
      show.go('drop');
      begin('drop');
    } else if (event === 'landed') {
      begin('keep');
      say('I’ll keep it safe.');
      await wait(750);
      show.go('keep');
    } else if (event === 'closed') {
      await wait(500);
      if (part !== 'keep') return;
      finish('That’s one.');
    }
  };

  const finish = (words: string) => {
    scene.endRitual();
    scene.setNotes([lookOf(mood)]);
    scene.setKeepsakes(['first']);
    show.go('home');
    begin('end');
    say(words, 'On January 1, something happens to the jar. You’ll have to see it for yourself.');
    focus(find('.ending .button'));
  };
  find('.skip').addEventListener('click', () => {
    dark.getAnimations().forEach((animation) => animation.cancel());
    dark.style.opacity = '0';
    finish('It starts with one.');
  });

  // --- One finger or the mouse, on whatever is being moved

  let grip: { x: number; y: number; moved: boolean; last: { x: number; y: number; at: number }; vx: number; vy: number } | null =
    null;
  const here = (event: PointerEvent) => {
    const { left, top } = stage.getBoundingClientRect();
    return { x: event.clientX - left, y: event.clientY - top };
  };
  hand.addEventListener('pointerdown', (event) => {
    const at = here(event);
    grip = { ...at, moved: false, last: { ...at, at: event.timeStamp }, vx: 0, vy: 0 };
    hand.setPointerCapture(event.pointerId);
  });
  hand.addEventListener('pointermove', (event) => {
    if (!grip) return;
    const at = here(event);
    if (!grip.moved) {
      if (Math.hypot(at.x - grip.x, at.y - grip.y) < 5) return;
      grip.moved = true;
      show.grab();
    }
    const elapsed = Math.max(0.008, (event.timeStamp - grip.last.at) / 1000);
    grip.vx = (at.x - grip.last.x) / elapsed;
    grip.vy = (at.y - grip.last.y) / elapsed;
    grip.last = { ...at, at: event.timeStamp };
    show.drag(at.x - grip.x, at.y - grip.y);
  });
  const letGo = (event: PointerEvent) => {
    const current = grip;
    grip = null;
    if (!current) return;
    if (!current.moved) {
      if (event.type === 'pointerup') tapped();
    } else show.release(current.vx, current.vy);
  };
  hand.addEventListener('pointerup', letGo);
  hand.addEventListener('pointercancel', letGo);
  // Only from a keyboard or a screen reader: a pointer has been dealt with above.
  hand.addEventListener('click', (event) => event.detail === 0 && tapped());
  const tapped = () => {
    if (part === 'fold' || part === 'drop') show.tap();
  };

  addEventListener('resize', () => show.resize(places()));

  // --- Every frame

  let last = 0;
  let frame = 0;
  let dusk = -1;
  const tick = (now: number) => {
    const elapsed = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    show.advance(elapsed);
    const view = show.view();
    if (part !== 'end') scene.setRitualMoment(show.moment());
    if (view.dusk !== dusk) {
      dusk = view.dusk ?? 0;
      stage.style.setProperty('--dusk', dusk.toFixed(3));
      stage.classList.toggle('day', dusk < 0.5);
    }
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
  scene.setNotes([]);
  begin('light');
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
