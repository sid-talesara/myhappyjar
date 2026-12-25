import { diffInDays, toDateKey } from './dateKey';

/** Days a note rests in the jar before it can come out early. */
export const RESTS_FOR_DAYS = 7;

export interface ResurfacableNote {
  id: number;
  date_key: string;
}

/**
 * Picks notes for resurfacing.
 *
 * Rules:
 * - Only notes older than minAgeDays (default 7) are eligible.
 * - Exclude notes whose IDs are in revealedIds.
 * - Return at most `limit` notes, chosen randomly. Those that are `wanted` come first.
 */
export function pickResurfacedNotes<Kept extends ResurfacableNote>(
  notes: Kept[],
  revealedIds: number[],
  limit: number,
  minAgeDays = RESTS_FOR_DAYS,
  wanted?: (note: Kept, eligible: Kept[]) => boolean,
): Kept[] {
  const todayKey = toDateKey(new Date());
  const revealedSet = new Set(revealedIds);

  const eligible = notes.filter((n) => {
    if (revealedSet.has(n.id)) return false;
    const age = diffInDays(n.date_key, todayKey);
    return age >= minAgeDays;
  });

  // Fisher-Yates shuffle then slice
  for (let i = eligible.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [eligible[i], eligible[j]] = [eligible[j], eligible[i]];
  }

  if (!wanted) return eligible.slice(0, limit);
  const first = eligible.filter((note) => wanted(note, eligible));
  const others = eligible.filter((note) => !first.includes(note));
  return [...first, ...others].slice(0, limit);
}
