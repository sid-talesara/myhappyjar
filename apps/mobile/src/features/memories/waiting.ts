import { diffInDays, parseDateKey } from '@myhappyjar/core';

export interface Waiting {
  line: string;
  detail: string;
}

/** The first count at which a fifth of the jar is a whole note. */
const ENOUGH = 5;
const NUMBERS = ['no', 'one', 'two', 'three', 'four'];

function dayFor(dateKey: string, todayKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  return diffInDays(todayKey, dateKey) === 1
    ? 'tomorrow'
    : `on ${new Date(year, month - 1, day).toLocaleDateString('en-US', { weekday: 'long' })}`;
}

interface JarState {
  year: number;
  count: number;
  used: number;
  cap: number;
  /** The first day a note that is still folded has rested enough. */
  readyOn: string | null;
  todayKey: string;
}

/** What the jar says when it is opened and has nothing to give yet, or null when it has. */
export function waitingFor({ year, count, used, cap, readyOn, todayKey }: JarState): Waiting | null {
  if (count === 0) {
    return { line: 'Nothing in here yet.', detail: 'Put in one good thing, and I’ll keep it for a day you need it.' };
  }
  if (count < ENOUGH) {
    const more = ENOUGH - count;
    return {
      line: 'I’m keeping them safe.',
      detail: `You have ${NUMBERS[count]} so far. With ${NUMBERS[more]} more, I can start giving a few back.`,
    };
  }
  if (used >= cap) {
    return {
      line: 'That’s all for now.',
      detail: `I’ll have more for you as I fill up, and all of it on January 1, ${year + 1}.`,
    };
  }
  if (readyOn && readyOn > todayKey) {
    return {
      line: 'They’re still resting.',
      detail: `Notes rest for a week, so they feel like a surprise. The first one is ready ${dayFor(readyOn, todayKey)}.`,
    };
  }
  return null;
}
