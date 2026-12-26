/**
 * @file client/src/sync/__tests__/syncService.test.js - Exercises the local sync queue.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain In-memory tables and a simulated API let the queue run without a browser. The tests check ordering, acknowledgements and retry behavior.
 * @dependsOn syncService.js and Vitest
 * @usedBy client test command
 * @contract Change
 * @status real
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const rows = new Map();
  const changes = {
    toArray: async () => [...rows.values()],
    update: async (id, patch) => { rows.set(id, { ...rows.get(id), ...patch }); },
  };
  const db = {
    changes,
    meta: { put: vi.fn() },
    conflicts: { bulkPut: vi.fn() },
  };
  return { rows, db, api: vi.fn(), session: vi.fn() };
});
vi.mock('../../db/db.js', () => ({ db: mocks.db }));
vi.mock('../../services/apiClient.js', () => ({ apiRequest: mocks.api }));
vi.mock('../../auth/session.js', () => ({ getSession: mocks.session }));
import { syncNow } from '../syncService.js';

beforeEach(() => {
  mocks.rows.clear();
  mocks.api.mockReset();
  mocks.db.meta.put.mockClear();
  mocks.session.mockReset();
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('window', { Event: class {}, dispatchEvent: vi.fn() });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('sync queue', () => {
  it('sends urgent prescriptions before normal edits and records acknowledgements', async () => {
    mocks.rows.set('normal', { id: 'normal', entity: 'patient', op: 'set', priority: 'normal', lamport: 1 });
    mocks.rows.set('urgent', { id: 'urgent', entity: 'prescription', op: 'create', priority: 'urgent', lamport: 2, value: { id: 'rx', patientId: 'p' } });
    mocks.api.mockImplementation(async (path) => {
      if (path === '/sync/push') return { acked: ['normal'], conflicts: [] };
      if (path === '/patients') return { patients: [] };
      if (path === '/conflicts') return { conflicts: [] };
      return {};
    });
    expect(await syncNow()).toBe(true);
    expect(mocks.api.mock.calls.map(([path]) => path).slice(0, 2)).toEqual(['/prescriptions', '/sync/push']);
    expect(mocks.rows.get('normal').synced).toBe(true);
    expect(mocks.rows.get('urgent').synced).toBe(true);
  });
  it('keeps a failed change for the next attempt', async () => {
    mocks.rows.set('rx', { id: 'rx', entity: 'prescription', op: 'create', priority: 'normal', lamport: 1, value: { id: 'record', patientId: 'p' } });
    mocks.api.mockImplementation(async (path) => {
      if (path.startsWith('/prescriptions')) throw new Error('Unavailable');
      if (path === '/patients') return { patients: [] };
      return { conflicts: [] };
    });
    expect(await syncNow()).toBe(false);
    expect(mocks.rows.get('rx').synced).not.toBe(true);
    mocks.api.mockImplementation(async (path) => path === '/patients' ? { patients: [] } : { conflicts: [] });
    expect(await syncNow()).toBe(true);
    expect(mocks.rows.get('rx').synced).toBe(true);
  });
});
describe('demo session refresh', () => {
  it('marks a patient missing from the current demo server', async () => {
    mocks.session.mockResolvedValue({ user: { role: 'patient', patientId: 'old' } });
    mocks.api.mockResolvedValue({ patients: [] });
    expect(await syncNow()).toBe(false);
    expect(mocks.db.meta.put).toHaveBeenCalledWith({ key: 'staleDemoPatient', value: 'old' });
  });
  it('marks a patient session rejected by the restarted server', async () => {
    mocks.session.mockResolvedValue({ user: { role: 'patient', patientId: 'old' } });
    mocks.api.mockRejectedValue(Object.assign(new Error('Sign in again'), { status: 401 }));
    expect(await syncNow()).toBe(false);
    expect(mocks.db.meta.put).toHaveBeenCalledWith({ key: 'staleDemoPatient', value: 'old' });
  });
});