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
import { clearSession, saveSession } from '../../auth/session.js';

beforeAll(async () => { await db.open(); });
afterAll(async () => { await db.delete(); });

describe('sync status', () => {
  it('starts with an empty queue', async () => {
    expect(await readSyncStatus()).toEqual({ pending: 0, blocked: 0, conflicts: 0, lastSync: null, attempt: null });
  });

  it('counts pending changes and open conflicts and reports the last sync', async () => {
    await saveSession({ user: { id: 'worker', role: 'worker' }, expiresAt: '2099-01-01T00:00:00Z' });
    await db.patients.put({ id: 'p', createdBy: 'worker' });
    await db.changes.bulkPut([{ id: 'a', userId: 'worker', synced: false, conflictId: 'c' }, { id: 'b', userId: 'worker', synced: true }, { id: 'other', userId: 'other', synced: false }]);
    await db.conflicts.bulkPut([{ id: 'c', patientId: 'p', status: 'open' }, { id: 'd', status: 'resolved' }, { id: 'other', patientId: 'other', status: 'open' }]);
    await db.meta.put({ key: 'lastSyncAttempt:worker', value: { at: '2026-12-21T11:00:00Z', outcome: 'failed' } });
    await db.meta.put({ key: 'lastSync:worker', value: '2026-12-21T10:00:00Z' });
    expect(await readSyncStatus()).toEqual({ pending: 1, blocked: 1, conflicts: 1, lastSync: '2026-12-21T10:00:00Z', attempt: { at: '2026-12-21T11:00:00Z', outcome: 'failed' } });
    await clearSession();
    expect(await readSyncStatus()).toEqual({ pending: 0, blocked: 0, conflicts: 0, lastSync: null, attempt: null });
  });
});
