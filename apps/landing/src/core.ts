/** The parts of @myhappyjar/core that the jar scene uses, without the database behind them. */
export const NOTE_COLORS = ['cream', 'ecru', 'terracotta', 'honey', 'dusk', 'rose'] as const;
export type NoteColorEnum = (typeof NOTE_COLORS)[number];
export type KeepsakeKind = 'first' | 'fifty' | 'hundred' | 'year';
