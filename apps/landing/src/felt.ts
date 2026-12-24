/** How the year felt: every note sorted by mood. Each mood can be opened to read a few. */
import { SAMPLE_YEAR } from './jar';
import { NOTE_COLORS, type NoteColorEnum } from './core';
import { foldedShape } from './sketch';
import { colors } from './ui';

/** Notes that each drawn shape stands for. */
const EACH = 8;

const MOODS: Record<NoteColorEnum, { name: string; notes: string[] }> = {
  cream: { name: 'Joyful', notes: ['We got the last table.', 'Cut two kites in a row.', 'The bus driver waited for me.'] },
  ecru: { name: 'Cozy', notes: ['Soup, socks, and rain outside.', 'Slept till ten.', 'The blanket was still warm from the dryer.'] },
  terracotta: {
    name: 'Loved',
    notes: ['Ma saved me the crispy bit.', 'Didi and I danced in the kitchen while the dal burned.', 'He remembered how I take my tea.'],
  },
  honey: { name: 'Calm', notes: ['An hour with no phone.', 'Watered the plants. Sat with them a while.', 'Nobody needed anything till noon.'] },
  dusk: { name: 'Hopeful', notes: ['Sent the email I was scared of.', 'The seeds came up. All four.', 'She said to call her on Monday.'] },
  rose: { name: 'Dreamy', notes: ['Rain on the tin roof.', 'Got the window seat.', 'The moon followed the train home.'] },
};

export function felt() {
  const section = document.querySelector<HTMLElement>('.felt')!;
  const columns = section.querySelector<HTMLElement>('.columns')!;
  const note = section.querySelector<HTMLElement>('.unfolded')!;
  const words = note.querySelector('p')!;
  const opened = new Map<NoteColorEnum, number>();

  columns.innerHTML = NOTE_COLORS.map((mood) => {
    const count = SAMPLE_YEAR.filter((each) => each === mood).length;
    const pile = Array.from({ length: Math.round(count / EACH) }, (_, i) => {
      const lean = Math.sin(i * 7.3 + count) * 11;
      return `<span style="--i:${i};--lean:${lean.toFixed(1)}deg">${foldedShape(mood)}</span>`;
    }).join('');
    const { name } = MOODS[mood];
    return `<button type="button" data-mood="${mood}" aria-label="${name}, ${count} notes. Unfold one.">
      <span class="pile">${pile}</span><span class="name">${name}</span><span class="many">${count}</span></button>`;
  }).join('');

  const open = (mood: NoteColorEnum) => {
    const turn = opened.get(mood) ?? 0;
    opened.set(mood, turn + 1);
    const { notes } = MOODS[mood];
    note.style.setProperty('--paper', colors.noteColors[mood]);
    note.style.setProperty('--pencil', colors.notePencils[mood]);
    words.textContent = notes[turn % notes.length];
    columns.querySelectorAll('button').forEach((button) => button.classList.toggle('open', button.dataset.mood === mood));
    note.classList.remove('unfolding');
    void note.offsetWidth; // Starts the unfolding again.
    note.classList.add('unfolding');
  };
  columns.addEventListener('click', (event) => {
    const button = (event.target as Element).closest('button');
    if (button) open(button.dataset.mood as NoteColorEnum);
  });
  open('cream');
}
