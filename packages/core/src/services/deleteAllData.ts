import { DatabaseClient } from '../types/DatabaseClient';

/** Removes every jar, note and reveal, and returns preferences to first-launch defaults. */
export function deleteAllData(db: DatabaseClient): void {
  db.run('DELETE FROM restricted_reveals');
  db.run('DELETE FROM note_versions');
  db.run('DELETE FROM notes');
  db.run('DELETE FROM keepsakes');
  db.run('DELETE FROM jars');
  db.run('DELETE FROM preferences');
  db.run('INSERT INTO preferences (id) VALUES (1)');
  db.run('UPDATE streak_summary SET current_streak = 0, longest_streak = 0, last_completed_date_key = NULL');
}
