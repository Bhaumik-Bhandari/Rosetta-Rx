/**
 * @file client/src/sync/syncStatus.js - Summarizes the local sync queue.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The status view reads counts and the last successful sync time from IndexedDB.
 * @dependsOn Dexie
 * @usedBy SyncStatusPage.jsx
 * @contract local sync metadata
 * @status real
 */
import { db } from '../db/db.js';

export async function readSyncStatus() {
  const [changes, blocked, conflicts, lastSync, attempt] = await Promise.all([
    db.changes.filter((change) => !change.synced).count(),
    db.changes.filter((change) => !change.synced && Boolean(change.conflictId)).count(),
    db.conflicts.filter((conflict) => conflict.status === 'open').count(),
    db.meta.get('lastSync'),
    db.meta.get('lastSyncAttempt'),
  ]);
  return { pending: changes, blocked, conflicts, lastSync: lastSync?.value || null, attempt: attempt?.value || null };
}
