import type { DatabaseClient } from '@myhappyjar/core';
import type { SQLiteDatabase } from 'expo-sqlite';

export function createExpoSqliteClient(db: SQLiteDatabase): DatabaseClient {
  return {
    execute<T = unknown>(sql: string, args: unknown[] = []): { rows: T[] } {
      const rows = args.length > 0 ? db.getAllSync<T>(sql, args as never[]) : db.getAllSync<T>(sql);
      return { rows };
    },
    run(sql: string, args: unknown[] = []) {
      const res = args.length > 0 ? db.runSync(sql, args as never[]) : db.runSync(sql);
      return { changes: res.changes, lastInsertRowid: res.lastInsertRowId };
    },
  };
}
