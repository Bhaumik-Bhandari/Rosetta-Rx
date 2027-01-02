import 'fake-indexeddb/auto';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { db } from '../../../db/db.js';
import { getVisitLock, isVisitLocked, lockVisit, unlockVisit } from '../visitLock.js';

beforeAll(async () => {
  const storage = new Map();
  vi.stubGlobal('window', { TextEncoder: globalThis.TextEncoder, Event: globalThis.Event, dispatchEvent: () => {}, localStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  } });
  await db.open();
});
afterAll(async () => { await db.delete(); vi.unstubAllGlobals(); });

it('requires consent and keeps the visit locked until the correct PIN is entered', async () => {
  await expect(lockVisit('1234', { patientId: 'p' })).rejects.toThrow();
  await lockVisit('1234', { patientId: 'p', consentAt: '2027-01-01T10:00:00.000Z' });
  expect(isVisitLocked()).toBe(true);
  expect((await getVisitLock()).hash).not.toBe('1234');
  expect(await unlockVisit('4321')).toBe(false);
  expect(isVisitLocked()).toBe(true);
  expect(await unlockVisit('1234')).toBe(true);
  expect(isVisitLocked()).toBe(false);
});

it('keeps the visit locked after reopening the local database', async () => {
  await lockVisit('5678', { patientId: 'p', consentAt: '2027-01-01T10:00:00.000Z' });
  db.close();
  await db.open();
  expect(isVisitLocked()).toBe(true);
  expect((await getVisitLock()).patientId).toBe('p');
  expect(await unlockVisit('0000')).toBe(false);
  expect(await unlockVisit('5678')).toBe(true);
});
