/**
 * @file client/src/sync/__tests__/syncStatus.test.js - Checks local sync summaries.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Counts reflect pending changes and open conflicts in the local database.
 * @dependsOn fake-indexeddb, Dexie and syncStatus.js
 * @usedBy client tests
 * @contract local sync metadata
 * @status real
 */
import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '../../db/db.js';
import { readSyncStatus } from '../syncStatus.js';

beforeAll(async () => { await db.open(); });
afterAll(async () => { await db.delete(); });

describe('sync status', () => {
  it('starts with an empty queue', async () => {
    expect(await readSyncStatus()).toEqual({ pending: 0, blocked: 0, conflicts: 0, lastSync: null, attempt: null });
  });

  it('counts pending changes and open conflicts and reports the last sync', async () => {
    await db.changes.bulkPut([{ id: 'a', synced: false, conflictId: 'c' }, { id: 'b', synced: true }]);
    await db.conflicts.bulkPut([{ id: 'c', status: 'open' }, { id: 'd', status: 'resolved' }]);
    await db.meta.put({ key: 'lastSyncAttempt', value: { at: '2026-12-21T11:00:00Z', outcome: 'failed' } });
    await db.meta.put({ key: 'lastSync', value: '2026-12-21T10:00:00Z' });
    expect(await readSyncStatus()).toEqual({ pending: 1, blocked: 1, conflicts: 1, lastSync: '2026-12-21T10:00:00Z', attempt: { at: '2026-12-21T11:00:00Z', outcome: 'failed' } });
  });
});
