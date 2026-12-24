import * as SQLite from 'expo-sqlite';
import { runMigrations } from '@myhappyjar/core';
import { createExpoSqliteClient } from './ExpoSqliteClient';
import type { DatabaseClient } from '@myhappyjar/core';

export async function openAndMigrate(): Promise<DatabaseClient> {
  // A fresh connection: on Android a cached one can already be closed after a reload.
  const db = SQLite.openDatabaseSync('myhappyjar.db', { useNewConnection: true });
  const client = createExpoSqliteClient(db);
  runMigrations(client);
  return client;
}
