export interface Preferences {
  id: number;
  haptics_enabled: number; // 0 or 1
  sound_enabled: number; // 0 or 1
  prompt_enabled: number; // 0 or 1
  sync_enabled: number; // 0 or 1
  onboarding_completed: number; // 0 or 1
  app_lock_enabled: number; // 0 or 1
  biometric_enabled: number; // 0 or 1
  /** Year of the last completed jar the user was told about. Drives the year-end card. */
  last_opened_jar_year: number | null;
  /** The name on the jar's tag. */
  owner_name: string | null;
  /** Which handwriting the user's words appear in. Null is the usual one. */
  handwriting: string | null;
  /** The day an old note was last unfolded for the day, and which one. */
  last_memory_key: string | null;
  last_memory_note_id: number | null;
}

export interface UpdatePreferencesInput {
  haptics_enabled?: number;
  sound_enabled?: number;
  prompt_enabled?: number;
  sync_enabled?: number;
  onboarding_completed?: number;
  app_lock_enabled?: number;
  biometric_enabled?: number;
  last_opened_jar_year?: number | null;
  owner_name?: string | null;
  handwriting?: string | null;
  last_memory_key?: string | null;
  last_memory_note_id?: number | null;
}
