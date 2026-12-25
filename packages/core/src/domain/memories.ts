import { diffInDays, parseDateKey } from './dateKey';
import { Note } from '../types/Note';

/** Describes how long ago a note was written, e.g. "3 months ago". */
export function describeAge(dateKey: string, todayKey: string): string {
  const then = parseDateKey(dateKey);
  const now = parseDateKey(todayKey);
  const days = diffInDays(dateKey, todayKey);

  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;

  if (then.month === now.month && then.day === now.day) {
    const years = now.year - then.year;
    return years === 1 ? 'One year ago today' : `${years} years ago today`;
  }

  let months = (now.year - then.year) * 12 + (now.month - then.month);
  if (now.day < then.day) months -= 1;
  if (months < 1) {
    const weeks = Math.floor(days / 7);
    return weeks === 1 ? 'A week ago' : `${weeks} weeks ago`;
  }
  if (months < 12) return months === 1 ? 'A month ago' : `${months} months ago`;
  const years = Math.floor(months / 12);
  return years === 1 ? 'Over a year ago' : `Over ${years} years ago`;
}

/** Small stable hash, so the day's choice does not change on every visit. */
function dailyRank(noteId: number, todayKey: string): number {
  let hash = 2166136261;
  for (const char of `${todayKey}:${noteId}`) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  }
  return hash;
}

/** The one note for today: from this very day in an earlier year if there is one, or else any of them. */
export function pickForDay(notes: Note[], todayKey: string): Note | null {
  const rank = (note: Note) => dailyRank(note.id, todayKey);
  const isAnniversary = (note: Note) => note.date_key < todayKey && note.date_key.slice(5) === todayKey.slice(5);
  const anniversaries = notes.filter(isAnniversary);
  const from = anniversaries.length > 0 ? anniversaries : notes;
  return from.reduce<Note | null>((best, note) => (best && rank(best) <= rank(note) ? best : note), null);
}

export interface MonthGroup {
  /** "YYYY-MM" */
  key: string;
  notes: Note[];
}

/** Groups notes by month, newest first. */
export function groupByMonth(notes: Note[]): MonthGroup[] {
  const groups = new Map<string, Note[]>();
  const newestFirst = [...notes].sort((a, b) => b.date_key.localeCompare(a.date_key));
  for (const note of newestFirst) {
    const key = note.date_key.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), note]);
  }
  return [...groups].map(([key, items]) => ({ key, notes: items }));
}
