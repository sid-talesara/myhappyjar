/** A year in one jar, filled by scrolling. */
import { clamp01, easeInOut, lerp } from '@scene/math';
import { keepsakesFor, lookOf, PageJar, SAMPLE_YEAR, YEAR } from './jar';

const LOOKS = SAMPLE_YEAR.map(lookOf);
/** Notes in the jar as each part of the story begins, and at the end. */
const FILLED = [0, 1, 44, 150, 232, SAMPLE_YEAR.length];
const DATE = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
const ROUGH_DAY = 3;
const LAST = 4;

export function year(still: boolean) {
  const section = document.querySelector<HTMLElement>('.year')!;
  const stage = section.querySelector<HTMLElement>('.stage')!;
  const parts = [...section.querySelectorAll<HTMLElement>('.part')];
  const count = section.querySelector<HTMLElement>('.count')!;
  let jar: PageJar | null = null;
  let at = -1;
  let frame = 0;
  let shown = '';

  const target = () => {
    const { top, height } = section.getBoundingClientRect();
    return clamp01(-top / (height - stage.offsetHeight)) * parts.length;
  };

  const show = (k: number) => {
    const part = Math.min(parts.length - 1, Math.floor(k));
    const along = k - part;
    // The last part leaves time to see the full jar sealed.
    const filling = part === LAST ? Math.min(1, along / 0.55) : along;
    const notes = part === 0 ? Number(along > 0.6) : Math.round(lerp(FILLED[part], FILLED[part + 1], filling));
    const finished = part === LAST && along > 0.62;
    // The jar is open while an old note is out of it.
    const lid = part === ROUGH_DAY ? easeInOut(clamp01(Math.min((along - 0.1) / 0.2, (0.98 - along) / 0.15))) : 0;

    parts.forEach((element, i) => element.classList.toggle('now', i === part));
    stage.classList.toggle('reading', part === ROUGH_DAY && along > 0.28 && along < 0.88);
    const day = notes < 2 ? 0 : Math.round((notes / LOOKS.length) * 364);
    const date = DATE.format(Date.UTC(YEAR, 0, 1 + day));
    const line = `${date}, ${notes} ${notes === 1 ? 'moment' : 'moments'} kept`;
    if (line !== shown) count.textContent = shown = line;

    if (!jar) return;
    jar.scene.setNotes(LOOKS.slice(0, notes));
    jar.scene.setKeepsakes(keepsakesFor(notes, finished));
    jar.view = { lid, spin: still ? 0 : Math.sin(k * 1.25) * 0.5, gleam: Math.sin(k * 2) * 0.6 };
    jar.paint();
  };

  const move = () => {
    const to = target();
    at = at < 0 || still ? to : at + (to - at) * 0.16;
    if (Math.abs(to - at) < 0.002) at = to;
    show(at);
    frame = at === to ? 0 : requestAnimationFrame(move);
  };
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(move);
  };

  // The second jar is only made when it is about to be seen.
  let listening = false;
  new IntersectionObserver(
    ([{ isIntersecting }]) => {
      if (isIntersecting && !jar) {
        jar = PageJar.create(stage.querySelector('canvas')!, stage.querySelector('.jar')!);
        jar?.turnedBy(stage.querySelector<HTMLElement>('.slot')!, !still);
      }
      if (isIntersecting === listening) return;
      listening = isIntersecting;
      if (listening) {
        addEventListener('scroll', wake, { passive: true });
        addEventListener('resize', wake);
        wake();
      } else {
        removeEventListener('scroll', wake);
        removeEventListener('resize', wake);
      }
    },
    { rootMargin: '60% 0px' },
  ).observe(section);
}
