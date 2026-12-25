import { ANY_DAY_THEMES, DATE_PROMPTS, GENTLE_PROMPTS, WEEKDAY_PROMPTS } from './catalog';
import { EARLIER_PROMPTS } from './earlierPrompts';
import { promptById, promptForDay } from './dailyPrompts';

const asked = [
  ...ANY_DAY_THEMES.flat(),
  ...Object.values(WEEKDAY_PROMPTS).flat(),
  ...Object.values(DATE_PROMPTS),
  ...GENTLE_PROMPTS,
];

const days = (from: string, count: number) =>
  Array.from({ length: count }, (_, i) => new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10));

describe('the questions', () => {
  it('have unique ids that never collide with the earlier prompts', () => {
    expect(new Set(asked.map((p) => p.id)).size).toBe(asked.length);
    expect(Math.min(...asked.map((p) => p.id))).toBeGreaterThan(EARLIER_PROMPTS.length);
  });

  it('are all different, short, and never yes or no', () => {
    expect(new Set(asked.map((p) => p.text)).size).toBe(asked.length);
    for (const { text } of asked) {
      expect(text.length).toBeLessThanOrEqual(64);
      expect(text).not.toMatch(/^(Did|Do|Does|Is|Are|Was|Were|Have|Has|Can|Could)\b/);
    }
  });

  it('come in themes of equal length', () => {
    expect(new Set(ANY_DAY_THEMES.map((theme) => theme.length)).size).toBe(1);
  });
});

describe('promptForDay', () => {
  it('does not repeat a question within 360 days', () => {
    const lastAsked = new Map<number, number>();
    days('2026-12-01', 365 * 5).forEach((day, i) => {
      const { id } = promptForDay(day);
      if (lastAsked.has(id)) expect(i - lastAsked.get(id)!).toBeGreaterThanOrEqual(360);
      lastAsked.set(id, i);
    });
  });

  it('asks weekday questions only on their weekday', () => {
    for (const day of days('2027-01-01', 365)) {
      const { id } = promptForDay(day);
      for (const [weekday, prompts] of Object.entries(WEEKDAY_PROMPTS)) {
        if (prompts.some((p) => p.id === id)) expect(new Date(day).getUTCDay()).toBe(Number(weekday));
      }
    }
  });

  it('asks dated questions on their date', () => {
    expect(promptForDay('2027-01-01')).toBe(DATE_PROMPTS['01-01']);
    expect(promptForDay('2028-02-29')).toBe(DATE_PROMPTS['02-29']);
  });

  it('swaps to different questions that the calendar does not ask nearby', () => {
    const calendar = days('2027-01-01', 365);
    const calendarIds = calendar.map((day) => promptForDay(day).id);
    for (let i = 14; i < calendar.length - 14; i++) {
      const nearby = calendarIds.slice(i - 14, i + 15);
      const swapped = Array.from({ length: 10 }, (_, n) => promptForDay(calendar[i], { swaps: n + 1 }).id);
      expect(new Set(swapped).size).toBe(10);
      expect(swapped.filter((id) => nearby.includes(id))).toEqual([]);
    }
  });

  it('asks only gentle questions on a rough day', () => {
    const ids = GENTLE_PROMPTS.map((_, swaps) => promptForDay('2027-03-04', { swaps, gentle: true }).id);
    expect(ids.sort()).toEqual(GENTLE_PROMPTS.map((p) => p.id));
  });
});

describe('promptById', () => {
  it('still finds the question an older note was written to', () => {
    expect(promptById(1)).toBe('What small thing made you smile today?');
    expect(promptById(60)).toBe('What is something simple that you have today that feels like enough?');
  });

  it('finds every current question, and nothing for unknown ids', () => {
    for (const { id, text } of asked) expect(promptById(id)).toBe(text);
    expect(promptById(null)).toBeNull();
    expect(promptById(99_999)).toBeNull();
  });
});
