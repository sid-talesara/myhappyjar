import { DatabaseClient } from '../types/DatabaseClient';
import {
  CREATE_JARS_TABLE,
  CREATE_KEEPSAKES_TABLE,
  CREATE_NOTES_TABLE,
  CREATE_NOTE_VERSIONS_TABLE,
  CREATE_PREFERENCES_TABLE,
  CREATE_PROMPTS_TABLE,
  CREATE_RESTRICTED_REVEALS_TABLE,
  CREATE_STREAK_SUMMARY_TABLE,
} from './schema';

export interface Migration {
  version: number;
  description: string;
  up: (db: DatabaseClient) => void;
}

export const migrations: Migration[] = [
  {
    version: 1,
    description: 'Create initial schema: jars, notes, restricted_reveals, streak_summary, prompts, preferences',
    up(db) {
      db.run(CREATE_JARS_TABLE);
      db.run(CREATE_NOTES_TABLE);
      db.run(CREATE_RESTRICTED_REVEALS_TABLE);
      db.run(CREATE_STREAK_SUMMARY_TABLE);
      db.run(CREATE_PROMPTS_TABLE);
      db.run(CREATE_PREFERENCES_TABLE);
      // Seed singleton streak_summary row
      db.run(
        `INSERT OR IGNORE INTO streak_summary (id, current_streak, longest_streak, last_completed_date_key) VALUES (1, 0, 0, NULL)`,
      );
      // Seed singleton preferences row
      db.run(`INSERT OR IGNORE INTO preferences (id) VALUES (1)`);
    },
  },
  {
    version: 2,
    description: 'App lock and year-end preferences; file every note under the jar for its own year',
    up(db) {
      db.run('ALTER TABLE preferences ADD COLUMN app_lock_enabled INTEGER NOT NULL DEFAULT 0');
      db.run('ALTER TABLE preferences ADD COLUMN biometric_enabled INTEGER NOT NULL DEFAULT 0');
      db.run('ALTER TABLE preferences ADD COLUMN last_opened_jar_year INTEGER');

      // Earlier builds saved every note to jar 1 and never updated note_count.
      db.run(`INSERT OR IGNORE INTO jars (year, created_at)
              SELECT DISTINCT CAST(substr(date_key, 1, 4) AS INTEGER), MIN(created_at)
              FROM notes GROUP BY substr(date_key, 1, 4)`);
      db.run(`UPDATE notes SET jar_id =
              (SELECT id FROM jars WHERE year = CAST(substr(notes.date_key, 1, 4) AS INTEGER))`);
      db.run('UPDATE jars SET note_count = (SELECT COUNT(*) FROM notes WHERE jar_id = jars.id)');
    },
  },
  {
    version: 3,
    description: 'The name on the tag and the chosen handwriting',
    up(db) {
      db.run('ALTER TABLE preferences ADD COLUMN owner_name TEXT');
      db.run('ALTER TABLE preferences ADD COLUMN handwriting TEXT');
    },
  },
  {
    version: 4,
    description: 'Keepsakes on the jar’s string',
    up(db) {
      db.run(CREATE_KEEPSAKES_TABLE);
    },
  },
  {
    version: 5,
    description: 'When a finished jar’s seal was broken, and the old note that surfaced last',
    up(db) {
      db.run('ALTER TABLE jars ADD COLUMN opened_at TEXT');
      db.run('ALTER TABLE preferences ADD COLUMN last_memory_key TEXT');
      db.run('ALTER TABLE preferences ADD COLUMN last_memory_note_id INTEGER');
    },
  },
  {
    version: 6,
    description: 'What a note said before it was changed',
    up(db) {
      db.run(CREATE_NOTE_VERSIONS_TABLE);
      db.run('CREATE INDEX IF NOT EXISTS note_versions_by_note ON note_versions (note_id)');
    },
  },
];

/**
 * Run all pending migrations against the given DatabaseClient.
 * Uses a simple `user_version` PRAGMA to track applied version.
 */
export function runMigrations(db: DatabaseClient): void {
  const result = db.execute<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = result.rows[0]?.user_version ?? 0;

  const pending = migrations.filter((m) => m.version > currentVersion);
  for (const migration of pending) {
    db.run('BEGIN');
    try {
      migration.up(db);
      db.run(`PRAGMA user_version = ${migration.version}`);
      db.run('COMMIT');
    } catch (error) {
      db.run('ROLLBACK');
      throw error;
    }
  }
}
