/**
 * The whole page is one visit to the jar. Nothing is explained: the visitor lights the lamp,
 * writes their name and a note, folds it, lets it fall, holds on while a year goes by, breaks
 * the seal, finds their note again and draws a circle around it all.
 *
 * The movements are the app's own (JarPerformance, yearOpening, Circle). Everything that can be
 * dragged can also be tapped, or pressed with a key.
 */
import { Circle, pathThrough, steadyCircle } from '@features/onboarding/circle';
import { JarPerformance, type PerformanceEvent } from '@features/onboarding/performance';
import { poured, sealedLayout, YEAR_BEATS, yearView } from '@features/shelf/yearOpening';
import { JAR_HEIGHT } from '@scene/drawing';
import { stageLayout, type SceneView } from '@scene/JarScene';
import { clamp01, easeInOut, lerp } from '@scene/math';
import { lerpLayout, type JarLayout } from '@scene/ritual';
import type { NoteColorEnum } from './core';
import { createPainter, keepsakesFor, lookOf, sampleYear, YEAR } from './jar';
import { drawName, drawPage } from './paper';
import { Pouring } from './pour';
import { sealHalves } from './seal';
import { foldedShape } from './sketch';
import { colors, penStroke, washShape } from './ui';

/** The part of the visit that is on now. It is also the stage's data-part, which shows what belongs to it. */
type Part = 'light' | 'name' | 'write' | 'fold' | 'drop' | 'keep' | 'year' | 'sealed' | 'open' | 'found' | 'circle' | 'end';

const FOLD_LINES = ['Fold it along the line.', 'Now in from the side.', 'And once more.'];
/** What goes in while the year passes. */
const MOMENTS = [
  'Cut two kites in a row.',
  'Got the window seat.',
  'First mango of summer.',
  'Rain on the tin roof.',
  'Slept till ten.',
  'Ma saved me a bite.',
  'Finished the book.',
  'We got the last table.',
];
const DATE = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
/** Seconds of holding that a whole year takes. */
const A_YEAR = 9;
/** A press shorter than this lets the year run on by itself. */
const TAP_MS = 300;
const FALLS_EVERY = 0.11;
const CLOUD = [
  20, 47, 8, 45, 7, 32, 20, 25, 25, 11, 40, 8, 54, 19, 70, 16, 77, 28, 87, 34, 84, 46, 73, 47, 46, 49, 20, 47,
];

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
  const tag = find<HTMLFormElement>('.tag');
  const composer = find<HTMLFormElement>('.composer');
  const paper = find('.composer .paper');
  const text = find<HTMLTextAreaElement>('textarea');
  const passing = find<HTMLButtonElement>('.passing');
  const count = find('.count');
  const seal = find<HTMLButtonElement>('.seal');
  const found = find('.found');
  const drawing = find<SVGSVGElement>('.drawing');
  const usesMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;

  let part: Part = 'light';
  let clock = 0;
  let partBegan = 0;
  let owner = '';
  let mood: NoteColorEnum = 'cream';
  let year = sampleYear(mood);

  // --- Where everything is

  const size = () => ({ width: stage.clientWidth, height: stage.clientHeight });
  // Room above for the lid while the year goes in, and below for the date and the button.
  const homeLayout = ({ width, height }: { width: number; height: number }): JarLayout => ({
    centerX: width / 2,
    bottom: height - Math.max(162, height * 0.2),
    height: Math.min(height * 0.42, width * 0.9),
  });
  // Room for a circle around it, between what is said and the waitlist.
  const circledLayout = ({ width, height }: { width: number; height: number }): JarLayout => ({
    centerX: width / 2,
    bottom: height * 0.75,
    height: Math.min(height * 0.33, width * 0.7),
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
    partBegan = clock;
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
    show.go('name');
    begin('name');
    say('Whose jar is it?');
    scene.setYear(null);
    if (usesMouse) focus(tag.querySelector('input')!);
  };
  pullable(cord, lightUp);

  // --- The tag

  tag.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (part !== 'name' || tag.classList.contains('tied')) return;
    tag.classList.add('tied');
    owner = tag.querySelector('input')!.value.trim();
    (document.activeElement as HTMLElement)?.blur();
    if (owner) {
      await document.fonts.load('80px Hand', owner);
      scene.setName(drawName(owner));
    }
    // The tag goes back to its string.
    const at = scene.tagPlace(show.view());
    const card = tag.querySelector('.card')!.getBoundingClientRect();
    const home = stage.getBoundingClientRect();
    const x = at.x - (card.left - home.left + card.width / 2);
    const y = at.y - (card.top - home.top + card.height / 2);
    if (!still) {
      await tag
        .querySelector('.card')!
        .animate([{}, { transform: `translate(${x}px, ${y}px) scale(${(0.54 * at.unit) / card.width}) rotate(4deg)` }], {
          duration: 650,
          easing: 'cubic-bezier(.5, 0, .3, 1)',
          fill: 'forwards',
        }).finished;
    }
    if (part !== 'name') return;
    scene.setYear(YEAR);
    show.go('write');
    begin('write');
    say('What made you\nsmile today?');
    if (usesMouse) focus(text);
  });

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
    year = sampleYear(mood);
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
      say(owner ? `It’s yours now, ${owner}.` : 'I’ll keep it safe.');
      await wait(750);
      show.go('keep');
    } else if (event === 'closed') {
      await wait(500);
      if (part !== 'keep') return;
      scene.endRitual();
      scene.setKeepsakes(keepsakesFor(1));
      show.go('home');
      begin('year');
      say('That was day one.', 'Now let the year go by.');
      count.textContent = 'January 1';
      focus(passing);
    }
  };

  // --- One finger or the mouse, on whatever is being moved

  let circle: Circle | null = null;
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
      if (part === 'circle') {
        circle = new Circle(around().middle);
        circle.start(at);
      } else show.grab();
    }
    const elapsed = Math.max(0.008, (event.timeStamp - grip.last.at) / 1000);
    grip.vx = (at.x - grip.last.x) / elapsed;
    grip.vy = (at.y - grip.last.y) / elapsed;
    grip.last = { ...at, at: event.timeStamp };
    if (part !== 'circle') show.drag(at.x - grip.x, at.y - grip.y);
    else if (circle) {
      const closed = circle.add(at);
      drawCircle(circle.points);
      if (closed) circleDrawn(circle);
    }
  });
  const letGo = (event: PointerEvent) => {
    const { current } = { current: grip };
    grip = null;
    if (!current) return;
    if (!current.moved) {
      if (event.type === 'pointerup') tapped();
    } else if (part === 'circle') {
      if (circle?.nearlyRound) circleDrawn(circle);
      else drawCircle([]);
    } else show.release(current.vx, current.vy);
  };
  hand.addEventListener('pointerup', letGo);
  hand.addEventListener('pointercancel', letGo);
  // Only from a keyboard or a screen reader: a pointer has been dealt with above.
  hand.addEventListener('click', (event) => event.detail === 0 && tapped());
  const tapped = () => {
    if (part === 'fold' || part === 'drop') show.tap();
    if (part === 'circle') void drawForThem();
  };

  // --- The year goes by

  let passed = 0;
  let running = false;
  let pressedAt = 0;
  let sinceFall = 0;
  let lid = 0;
  let notesIn = 1;
  const run = (on: boolean) => {
    running = on && part === 'year' && passed < 1;
    passing.classList.toggle('held', running);
  };
  passing.addEventListener('pointerdown', () => {
    pressedAt = performance.now();
    run(!running);
  });
  for (const end of ['pointerup', 'pointercancel', 'pointerleave']) {
    passing.addEventListener(end, () => {
      if (pressedAt && performance.now() - pressedAt > TAP_MS) run(false);
      pressedAt = 0;
    });
  }
  passing.addEventListener('click', (event) => event.detail === 0 && run(!running));
  passing.addEventListener('contextmenu', (event) => event.preventDefault());

  const fallers = find('.fallers');
  const dropOne = (color: NoteColorEnum, layout: JarLayout) => {
    const shape = document.createElement('div');
    shape.innerHTML = foldedShape(color);
    const unit = layout.height / JAR_HEIGHT;
    const x = layout.centerX + (Math.random() - 0.5) * unit * 0.7;
    const mouth = layout.bottom - unit * 2.75;
    const pile = layout.bottom - unit * (0.4 + 1.5 * (notesIn / year.length));
    const wide = unit * 0.36;
    shape.style.cssText = `left:${x - wide / 2}px;width:${wide}px`;
    fallers.append(shape);
    const spin = (Math.random() - 0.5) * 260;
    shape
      .animate(
        [
          { transform: `translateY(${mouth - unit * 1.1}px) rotate(0)`, opacity: 0 },
          { opacity: 1, offset: 0.15 },
          { opacity: 1, offset: 0.9 },
          { transform: `translateY(${pile}px) rotate(${spin}deg)`, opacity: 0 },
        ],
        { duration: 620, easing: 'cubic-bezier(.5, .1, .9, .6)' },
      )
      .finished.then(() => shape.remove());
  };

  let moment = -1;
  const passYear = (elapsed: number, layout: JarLayout) => {
    if (running) {
      // Slowly at first.
      passed = Math.min(1, passed + (elapsed / A_YEAR) * lerp(0.55, 1.25, clamp01(passed * 3)));
      sinceFall += elapsed;
      if (!still && lid > 0.8 && sinceFall > FALLS_EVERY && passed < 0.97) {
        sinceFall = 0;
        dropOne(year[Math.min(year.length - 1, notesIn + 3)], layout);
      }
    }
    const open = running && passed < 1 ? 1 : 0;
    lid += (open - lid) * (still ? 1 : 1 - Math.exp(-elapsed * 6));
    if (lid < 0.004) lid = 0;
    if (passed === 1 && running) void finishYear();
    const now = Math.max(1, Math.round(passed * year.length));
    if (now === notesIn) return;
    notesIn = now;
    scene.setNotes(year.slice(0, notesIn).map(lookOf));
    scene.setKeepsakes(keepsakesFor(notesIn));
    count.textContent = DATE.format(Date.UTC(YEAR, 0, 1 + Math.round(passed * 364)));
    const next = Math.min(MOMENTS.length - 1, Math.floor(passed * MOMENTS.length));
    if (next !== moment) say(MOMENTS[(moment = next)]);
  };
  const finishYear = async () => {
    run(false);
    await wait(still ? 200 : 900);
    if (part !== 'year') return;
    begin('sealed');
    say(`${YEAR} is full.\nBreak the seal.`);
    focus(seal);
  };

  // --- The seal, and how the year felt

  seal.innerHTML = sealHalves();
  let pouring: Pouring | null = null;
  let gone = 0;
  let sorted = false;
  seal.addEventListener('click', () => {
    if (part !== 'sealed') return;
    pouring = new Pouring(find('.poured-notes'), year);
    pouring.own.addEventListener('click', unfold);
    gone = 0;
    sorted = false;
    begin('open');
    say('');
  });
  const sortedOut = () => {
    sorted = true;
    say(`This is how\n${YEAR} felt.`, `${pouring!.summary} One of these is the note you wrote.`);
    pouring!.own.disabled = false;
    pouring!.own.classList.add('calls');
    if (usesMouse) focus(pouring!.own);
  };

  function unfold() {
    if (part !== 'open') return;
    begin('found');
    found.querySelector('p')!.textContent = text.value;
    say('There it is.', 'January 1');
    focus(found.querySelector('button')!);
  }
  found.querySelector('button')!.addEventListener('click', () => {
    begin('circle');
    resetJar();
    say('One last thing. Draw\na circle around it.');
    hand.setAttribute('aria-label', 'Draw a circle around the jar');
    focus(hand);
  });

  // --- The circle

  const around = () => {
    const now = size();
    const jar = circledLayout(now);
    return {
      middle: { x: jar.centerX, y: jar.bottom - jar.height * 0.5 },
      across: Math.min(now.width * 0.44, jar.height * 0.56),
      down: jar.height * 0.69,
    };
  };
  const chalk = drawing.querySelector<SVGPathElement>('.chalk')!;
  const cloud = drawing.querySelector<SVGGElement>('.cloud')!;
  cloud.innerHTML =
    `<g><path d="${washShape(CLOUD, 4)}" fill="#3A2F26"/>` +
    `<path d="${penStroke(CLOUD, { width: 2.4, seed: 4, closed: true })}" fill="#F5EAD6"/>` +
    '<circle cx="34" cy="30" r="2.2"/><circle cx="53" cy="30" r="2.2"/><path class="mouth" d="M38 41q5-5 10 0"/></g>';
  const drawCircle = (points: { x: number; y: number }[], closed = false) =>
    chalk.setAttribute('d', pathThrough(points, closed));
  const cloudAt = (x: number, y: number) => `translate(${x - 5} ${y - 22}) scale(0.8)`;
  const drawForThem = async () => {
    const { middle, across, down } = around();
    const points = steadyCircle(middle, across, down);
    const made = new Circle(middle);
    made.start(points[0]);
    begin('end'); // Nothing else can be drawn now.
    stage.dataset.part = 'circle';
    for (let i = 1; i < points.length; i++) {
      made.add(points[i]);
      if (still) continue;
      drawCircle(points.slice(0, i + 1));
      await new Promise(requestAnimationFrame);
    }
    drawCircle(points);
    finish(made);
  };
  const circleDrawn = (made: Circle) => {
    if (part !== 'circle') return;
    grip = null;
    drawCircle(made.points, true);
    finish(made);
  };
  const finish = (made: Circle) => {
    begin('end');
    const { middle, across, down } = around();
    // A big circle draws itself in, clear of the words above and below it.
    const reach = (size: (p: { x: number; y: number }) => number) => Math.max(...made.points.map(size));
    const fit = Math.min(
      1,
      (down * 1.03) / reach((p) => Math.abs(p.y - middle.y)),
      (across * 1.2) / reach((p) => Math.abs(p.x - middle.x)),
    );
    chalk.style.transformOrigin = `${middle.x}px ${middle.y}px`;
    chalk.animate([{}, { transform: `scale(${fit})` }], {
      duration: still ? 1 : 600,
      easing: 'cubic-bezier(.3, 0, .2, 1)',
      fill: 'forwards',
    });
    const y = middle.y - down * 0.35;
    const edge = middle.x + (made.edgeAt(middle.y + (y - middle.y) / fit) - middle.x) * fit;
    cloud.setAttribute('transform', cloudAt(edge, y));
    say(
      'Nothing you write\nleaves this circle.',
      'The app has no account, no cloud and no tracking. Notes leave only when you share one or save a backup yourself.',
    );
    find('.whose').textContent = owner ? `${owner}’s first jar is nearly ready.` : 'Your first jar is nearly ready.';
  };

  /** The jar with the year back inside it, and its lid on. */
  const resetJar = () => {
    scene.endRitual();
    scene.setYear(YEAR);
    scene.setNotes(year.map(lookOf));
    scene.setKeepsakes(keepsakesFor(year.length));
  };

  find('.skip').addEventListener('click', () => {
    dark.getAnimations().forEach((animation) => animation.cancel());
    dark.style.opacity = '0';
    run(false);
    resetJar();
    const { middle, across, down } = around();
    const made = new Circle(middle);
    made.points = steadyCircle(middle, across, down);
    drawCircle(made.points);
    finish(made);
  });
  addEventListener('resize', () => {
    show.resize(places());
    if (part !== 'end') return;
    chalk.getAnimations().forEach((animation) => animation.cancel());
    const { middle, across, down } = around();
    drawCircle(steadyCircle(middle, across, down));
    cloud.setAttribute('transform', cloudAt(middle.x + across * 0.94, middle.y - down * 0.35));
  });

  // --- Every frame

  const viewNow = (elapsed: number): SceneView => {
    const now = size();
    const time = clock - partBegan;
    const settle = still ? 1 : easeInOut(clamp01(time / 1.1));
    const alive = still ? 0 : Math.floor(clock * 4.5) % 3;
    switch (part) {
      case 'year': {
        passYear(elapsed, homeLayout(now));
        return { ...show.view(), lid, spin: still ? 0 : passed * Math.PI * 2 };
      }
      case 'sealed': {
        const night = yearView(now, clock, null);
        return { ...night, layout: lerpLayout(homeLayout(now), night.layout, settle), dusk: settle };
      }
      case 'open': {
        const since = still ? YEAR_BEATS.sorted + 1 : time;
        const out = poured(year.length, since);
        if (out >= gone + 4 || (out === year.length && gone < out)) {
          gone = out;
          scene.setNotes(
            year.map(lookOf),
            Array.from({ length: gone }, (_, i) => year.length - 1 - i),
          );
        }
        pouring!.move(now, since);
        if (!sorted && since >= YEAR_BEATS.sorted) sortedOut();
        return yearView(now, clock, since);
      }
      case 'found':
        return { ...yearView(now, clock, YEAR_BEATS.sorted) };
      case 'circle':
      case 'end': {
        const layout = circledLayout(now);
        const below = { ...layout, bottom: now.height * 1.6 };
        const rise = part === 'end' ? 1 : settle;
        return { ...now, layout: lerpLayout(below, layout, rise), spin: 0, tilt: 0, dusk: 1, redraw: alive, gleam: still ? 0 : Math.sin(clock * 0.6) * 0.5 };
      }
      default:
        scene.setRitualMoment(show.moment());
        return show.view();
    }
  };

  let last = 0;
  let frame = 0;
  let dusk = -1;
  const tick = (now: number) => {
    const elapsed = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    clock += elapsed;
    show.advance(elapsed);
    const view = viewNow(elapsed);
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

  const sealPlace = () => {
    const jar = sealedLayout(size());
    seal.style.left = `${jar.centerX}px`;
    seal.style.top = `${jar.bottom - jar.height * 0.46}px`;
  };
  sealPlace();
  addEventListener('resize', sealPlace);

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
