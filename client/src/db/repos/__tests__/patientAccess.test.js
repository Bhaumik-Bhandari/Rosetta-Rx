/**
 * @file client/src/db/repos/__tests__/patientAccess.test.js - Checks account access to cached patients.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain These checks cover offline access after switching accounts. Server grants and family ownership determine which records can be opened.
 * @dependsOn fake-indexeddb, Dexie and patientAccess.js
 * @usedBy client test command
 * @contract local patient access
 * @status real
 */
import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '../../db.js';
import { accessiblePatients, canOpenPatient, rememberPatientAccess } from '../patientAccess.js';

beforeAll(async () => { await db.open(); });
afterAll(async () => { await db.delete(); });

describe('cached patient access', () => {
  const patients = [{ id: 'p1', createdBy: 'worker1' }, { id: 'p2', createdBy: 'worker2' }];
  it('limits patient and worker accounts to their own records', async () => {
    expect(await accessiblePatients({ user: { id: 'worker1', role: 'worker' } }, patients)).toEqual([patients[0]]);
    expect(await accessiblePatients({ user: { id: 'patient', role: 'patient', patientId: 'p2' } }, patients)).toEqual([patients[1]]);
    expect(await accessiblePatients(null, patients)).toEqual([]);
  });

  it('retains server grants offline and replaces them on the next refresh', async () => {
    const supervisor = { user: { id: 'supervisor', role: 'supervisor' } };
    await rememberPatientAccess(supervisor, patients);
    db.close();
    await db.open();
    expect(await accessiblePatients(supervisor, patients)).toEqual(patients);
    await rememberPatientAccess(supervisor, [patients[1]]);
    expect(await canOpenPatient(supervisor, patients[0])).toBe(false);
    expect(await canOpenPatient(supervisor, patients[1])).toBe(true);
  });

  it('keeps local family profiles with their owner', async () => {
    const profile = { id: 'family', ownerId: 'account1' };
    expect(await canOpenPatient({ user: { id: 'account1' } }, profile)).toBe(true);
    expect(await canOpenPatient({ user: { id: 'account2' } }, profile)).toBe(false);
  });
});
