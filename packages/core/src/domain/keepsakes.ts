import type { KeepsakeKind } from '../types/Keepsake';

/** How many notes a jar holds when each keepsake is earned. The year's own comes when the jar is finished. */
export const KEEPSAKE_AT: Record<Exclude<KeepsakeKind, 'year'>, number> = { first: 1, fifty: 50, hundred: 100 };

interface FinishedOrFilling {
  year: number;
  is_completed: number;
}

/** What a jar has earned from the days written in it, oldest first. */
export function keepsakesEarned(
  jar: FinishedOrFilling,
  dateKeys: readonly string[],
): { kind: KeepsakeKind; earned_on: string }[] {
  const earned: { kind: KeepsakeKind; earned_on: string }[] = [];
  for (const kind of ['first', 'fifty', 'hundred'] as const) {
    const day = dateKeys[KEEPSAKE_AT[kind] - 1];
    if (day) earned.push({ kind, earned_on: day });
  }
  if (jar.is_completed && dateKeys.length > 0) earned.push({ kind: 'year', earned_on: `${jar.year}-12-31` });
  return earned;
}
