/**
 * @file client/src/db/repos/__tests__/doseLogs.persistence.test.js - Checks local dose persistence.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The test closes and reopens an IndexedDB-backed Dexie database. Dose actions stay local and updates reuse the same entry.
 * @dependsOn fake-indexeddb, Dexie and doseLogs.js
 * @usedBy client tests
 * @contract DoseLog
 * @status real
 */
import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '../../db.js';
import { listDoseLogs, saveDoseLog, removeDoseLog } from '../doseLogs.js';

const dose = {
  id: 'demo-log', patientId: 'demo-patient', prescriptionId: 'demo-rx', itemId: 'demo-item',
  slot: 'morning', scheduledFor: '2026-12-21T08:00:00.000Z', status: 'taken',
  takenAt: '2026-12-21T08:05:00.000Z',
};

beforeAll(async () => { await db.open(); });
afterAll(async () => { await db.delete(); });

describe('local dose persistence', () => {
  it('retains a taken action after reopening the database without adding an outbox change', async () => {
    await saveDoseLog(dose);
    db.close();
    await db.open();
    expect(await listDoseLogs(dose.patientId)).toEqual([dose]);
    expect(await db.changes.count()).toBe(0);
  });

  it('updates the existing dose entry for the same scheduled dose', async () => {
    await saveDoseLog({ ...dose, id: 'another-id', status: 'skipped' });
    const logs = await listDoseLogs(dose.patientId);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ id: dose.id, status: 'skipped' });
  });
});

it('removes an explicitly undone dose action', async () => {
  await removeDoseLog(dose.id);
  expect(await listDoseLogs(dose.patientId)).toEqual([]);
  expect(await db.changes.count()).toBe(0);
});