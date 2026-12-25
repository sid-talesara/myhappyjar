import { ANY_DAY_THEMES, DATE_PROMPTS, GENTLE_PROMPTS, WEEKDAY_PROMPTS, type DailyPrompt } from './catalog';
import { EARLIER_PROMPTS } from './earlierPrompts';

const DAY_MS = 86_400_000;
const FIRST_DAY = Date.UTC(2026, 0, 1) / DAY_MS;

/** One day in each week gets a question about that weekday, taking turns in this order. */
const WEEKDAY_TURNS = [1, 6, 5, 0] as const;

const THEMES = ANY_DAY_THEMES.length;
const ANY_DAY_COUNT = THEMES * ANY_DAY_THEMES[0].length;

/**
 * How far each swap jumps through the any-day questions. It moves on by one theme, and the
 * first ten swaps all land at least two weeks away from what the calendar asks nearby.
 */
const SWAP_STEP = 121;

/** The question that belongs to this date or weekday, or null on an ordinary day. */
function occasionPrompt(day: number): DailyPrompt | null {
  const date = new Date(day * DAY_MS);
  const dated = DATE_PROMPTS[date.toISOString().slice(5, 10)];
  if (dated) return dated;

  // Day 0 was a Thursday, so adding 3 makes weeks start on Monday.
  const week = Math.floor((day + 3) / 7);
  const weekday = WEEKDAY_TURNS[week % WEEKDAY_TURNS.length];
  if (date.getUTCDay() !== weekday) return null;
  const prompts = WEEKDAY_PROMPTS[weekday];
  return prompts[Math.floor(week / WEEKDAY_TURNS.length) % prompts.length];
}

function anyDayPrompt(position: number): DailyPrompt {
  const index = position % ANY_DAY_COUNT;
  return ANY_DAY_THEMES[index % THEMES][Math.floor(index / THEMES)];
}

export interface PromptChoice {
  /** How many times the user has asked for another question. */
  swaps?: number;
  /** The user said it was a rough day. */
  gentle?: boolean;
}

/** The question for a day. The same day and choice always give the same question. */
export function promptForDay(dateKey: string, { swaps = 0, gentle = false }: PromptChoice = {}): DailyPrompt {
  const day = Date.parse(`${dateKey}T00:00:00Z`) / DAY_MS;
  if (gentle) return GENTLE_PROMPTS[(day * 7 + swaps) % GENTLE_PROMPTS.length];

  const occasion = occasionPrompt(day);
  if (occasion && swaps === 0) return occasion;

  // Only ordinary days use up an any-day question, so none is skipped.
  let ordinaryDays = 0;
  for (let past = FIRST_DAY; past < day; past++) {
    if (!occasionPrompt(past)) ordinaryDays++;
  }
  return anyDayPrompt(ordinaryDays + swaps * SWAP_STEP);
}

const TEXT_BY_ID = new Map<number, string>([
  ...EARLIER_PROMPTS.map((text, index): [number, string] => [index + 1, text]),
  ...[
    ...ANY_DAY_THEMES.flat(),
    ...Object.values(WEEKDAY_PROMPTS).flat(),
    ...Object.values(DATE_PROMPTS),
    ...GENTLE_PROMPTS,
  ].map(({ id, text }): [number, string] => [id, text]),
]);

/** The question a note was written to, including questions that are no longer asked. */
export function promptById(id: number | null): string | null {
  return id === null ? null : (TEXT_BY_ID.get(id) ?? null);
}
