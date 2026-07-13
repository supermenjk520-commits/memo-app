import { openDatabaseAsync } from 'expo-sqlite';

import type { DatabaseClient } from './repository';

let databasePromise: Promise<DatabaseClient> | undefined;

export function getDatabaseClient() {
  if (!databasePromise) {
    databasePromise = openDatabaseAsync('memo.db').then((database) => ({
      execAsync: (source) => database.execAsync(source),
      runAsync: (source, params = []) => database.runAsync(source, params),
      getAllAsync: (source, params = []) => database.getAllAsync(source, params),
      getFirstAsync: (source, params = []) => database.getFirstAsync(source, params),
    }));
  }

  return databasePromise;
}
