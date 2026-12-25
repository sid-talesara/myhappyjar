/** What the app is like, below the jar. It hints at January 1 and never shows it. */
import { NOTE_COLORS, type NoteColorEnum } from './core';
import { drawDoodle, foldedShape } from './sketch';
import { colors, penStroke, washShape, type DrawingName } from './ui';

const FEELINGS: Record<NoteColorEnum, { name: string; notes: string[] }> = {
  cream: { name: 'Joyful', notes: ['We got the last table.', 'Cut two kites in a row.', 'The bus driver waited for me.'] },
  ecru: { name: 'Cozy', notes: ['Soup, socks, and rain outside.', 'Slept till ten.', 'The blanket was still warm from the dryer.'] },
  terracotta: { name: 'Loved', notes: ['Ma saved me the crispy bit.', 'He remembered how I take my tea.', 'She called just to say goodnight.'] },
  honey: { name: 'Calm', notes: ['An hour with no phone.', 'Watered the plants. Sat with them a while.', 'Nobody needed anything till noon.'] },
  dusk: { name: 'Hopeful', notes: ['Sent the email I was scared of.', 'The seeds came up. All four.', 'She said to call her on Monday.'] },
  rose: { name: 'Dreamy', notes: ['Rain on the tin roof.', 'Got the window seat.', 'The moon followed the train home.'] },
};

/** From the app's daily questions. */
const QUESTIONS = [
  'What did you eat straight from the packet?',
  'What did you walk into a room for, then forget?',
  'Who let you go first?',
  'What plan were you glad got cancelled?',
  'What was the softest thing you touched today?',
  'What did an animal do that seemed almost human?',
  'If today were a film, what would it be called?',
  'What made a satisfying click, pop or crunch today?',
];

const CLOUD = [
  20, 47, 8, 45, 7, 32, 20, 25, 25, 11, 40, 8, 54, 19, 70, 16, 77, 28, 87, 34, 84, 46, 73, 47, 46, 49, 20, 47,
];

const find = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

/** Puts new words on a slip of paper and opens it again. */
function unfold(slip: HTMLElement, words: string) {
  slip.querySelector('p')!.textContent = words;
  slip.classList.remove('unfolding');
  void slip.offsetWidth;
  slip.classList.add('unfolding');
}

export function highlights(still: boolean) {
  feelings();
  questions();
  document.querySelectorAll<SVGElement>('svg[data-drawing]').forEach((svg) => {
    drawDoodle(svg, svg.dataset.drawing as DrawingName, svg.dataset.tint!);
  });
  voice();
  keepsakes(still);
  chalkCircle();
  arrivals();
}

function feelings() {
  const row = find('.feelings');
  const slip = find('.moods-shown .slip');
  const opened = new Map<NoteColorEnum, number>();
  row.innerHTML = NOTE_COLORS.map(
    (mood) => `<button type="button" data-mood="${mood}" aria-pressed="false">${foldedShape(mood)}<span>${FEELINGS[mood].name}</span></button>`,
  ).join('');
  const open = (mood: NoteColorEnum) => {
    const turn = opened.get(mood) ?? 0;
    opened.set(mood, turn + 1);
    slip.style.setProperty('--paper', colors.noteColors[mood]);
    slip.style.setProperty('--pencil', colors.notePencils[mood]);
    row.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.mood === mood)));
    const { notes } = FEELINGS[mood];
    unfold(slip, notes[turn % notes.length]);
  };
  row.addEventListener('click', (event) => {
    const button = (event.target as Element).closest('button');
    if (button) open(button.dataset.mood as NoteColorEnum);
  });
  open('cream');
}

function questions() {
  const slip = find('.asks .slip');
  let asked = 0;
  find('.asks button').addEventListener('click', () => {
    asked += 1;
    unfold(slip, QUESTIONS[asked % QUESTIONS.length]);
  });
}

/** A few seconds of somebody talking, in pen. */
function voice() {
  const heights = [4, 9, 14, 7, 11, 15, 10, 5, 8, 13, 15, 9, 12, 6, 10, 4];
  const strokes = heights.map((h, i) => penStroke([5 + i * 7.3, 17 - h, 5.6 + i * 7.3, 17 + h], { width: 2.6, seed: i + 2 }));
  find('.wave').innerHTML = `<path d="${strokes.join('')}" fill="${colors.ink}"/>`;
}

function keepsakes(still: boolean) {
  const sag = Array.from({ length: 15 }, (_, i) => [(330 * i) / 14, 6 + 88 * (i / 14) * (1 - i / 14)]);
  find('.twine').innerHTML = ['#A87850', '#CC9E6B']
    .map((color, i) => `<path fill="${color}" d="${penStroke(sag.flatMap(([x, y]) => [x, y + i * 2.6]), { width: 2.8, seed: 4 + i * 3 })}"/>`)
    .join('');
  const acorn = find('.string button');
  acorn.addEventListener('click', () => {
    if (still) return;
    acorn.animate(
      [0, 18, -13, 9, -5, 2, 0].map((angle) => ({ transform: `rotate(${angle}deg)`, easing: 'ease-in-out' })),
      { duration: 1700 },
    );
  });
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
