import 'fake-indexeddb/auto';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { db } from '../../db.js';
import { removePatientLocally } from '../deletePatient.js';

afterAll(async () => { await db.delete(); });
describe('patient deletion', () => {
  it('clears local records and queues a deletion with a persistent tombstone', async () => {
    vi.stubGlobal('window', { dispatchEvent: vi.fn(), Event: class {} });
    await db.patients.put({ id: 'p', createdBy: 'owner' });
    await db.prescriptions.put({ id: 'rx', patientId: 'p', imageRef: 'img' });
    await db.images.put({ id: 'img', prescriptionId: 'rx' });
    await removePatientLocally('p', 'owner');
    expect(await db.patients.get('p')).toBeUndefined();
    expect(await db.prescriptions.get('rx')).toBeUndefined();
    expect(await db.images.get('img')).toBeUndefined();
    expect((await db.meta.get('deletedPatient:p')).value).toBe(true);
    expect(await db.changes.where('recordId').equals('p').first()).toMatchObject({ op: 'delete', synced: false });
    vi.unstubAllGlobals();
  });
});
