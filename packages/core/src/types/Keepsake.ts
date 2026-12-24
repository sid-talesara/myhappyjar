export const KEEPSAKE_KINDS = ['first', 'fifty', 'hundred', 'year'] as const;
export type KeepsakeKind = (typeof KEEPSAKE_KINDS)[number];

/** A small charm on a jar's string. Once earned it is never taken away. */
export interface Keepsake {
  /** Year of the jar it belongs to. */
  year: number;
  kind: KeepsakeKind;
  /** "YYYY-MM-DD" */
  earned_on: string;
  /** 0 until the user has been shown it and it hangs on the jar. */
  is_hung: number;
}
