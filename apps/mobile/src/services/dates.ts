import { parseDateKey } from '@myhappyjar/core';

/** "2026-03-02" becomes "March 2, 2026", without shifting across time zones. */
export function formatDate(dateKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

/** "2026-03" becomes "March 2026". */
export function formatMonth(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}
