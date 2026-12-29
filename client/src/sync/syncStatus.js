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
import { getSession } from '../auth/session.js';
import { canOpenPatient } from '../db/repos/patientAccess.js';

export async function readSyncStatus(session = undefined) {
  const current = session === undefined ? await getSession() : session;
  if (!current?.user?.id) return { pending: 0, blocked: 0, conflicts: 0, lastSync: null, attempt: null };
  const userId = current.user.id;
  const open = await db.conflicts.filter((conflict) => conflict.status === 'open').toArray();
  const accessible = await Promise.all(open.map(async (conflict) => canOpenPatient(current, await db.patients.get(conflict.patientId || conflict.recordId))));
  const [changes, blocked, conflicts, lastSync, attempt] = await Promise.all([
    db.changes.filter((change) => change.userId === userId && !change.synced).count(),
    db.changes.filter((change) => change.userId === userId && !change.synced && Boolean(change.conflictId)).count(),
    Promise.resolve(accessible.filter(Boolean).length),
    db.meta.get('lastSync:' + userId),
    db.meta.get('lastSyncAttempt:' + userId),
  ]);
  return { pending: changes, blocked, conflicts, lastSync: lastSync?.value || null, attempt: attempt?.value || null };
}
