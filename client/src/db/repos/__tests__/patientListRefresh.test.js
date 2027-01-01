import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { db } from '../../db.js';
import { listPatients } from '../patients.js';

vi.mock('../../../auth/session.js', () => ({
  getSession: async () => ({ user: { id: 'supervisor', role: 'supervisor' } }),
}));
vi.mock('../../../services/apiClient.js', () => ({
  apiRequest: async () => ({ patients: [
    { id: 'visible', name: 'Demo', createdBy: 'worker' },
    { id: 'deleted', name: 'Deleted demo', createdBy: 'worker' },
  ] }),
}));

beforeAll(async () => {
  vi.stubGlobal('navigator', { onLine: true });
  await db.open();
  await db.meta.put({ key: 'deletedPatient:deleted', value: true });
});
afterAll(async () => {
  await db.delete();
  vi.unstubAllGlobals();
});

describe('patient list refresh', () => {
  it('caches visible server patients without restoring deleted records', async () => {
    expect((await listPatients()).map((patient) => patient.id)).toEqual(['visible']);
    expect(await db.patients.get('visible')).toBeDefined();
    expect(await db.patients.get('deleted')).toBeUndefined();
  });
});
