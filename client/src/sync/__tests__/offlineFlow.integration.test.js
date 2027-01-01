/**
 * @file client/src/sync/__tests__/offlineFlow.integration.test.js - Exercises offline sync against the real API.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain An isolated MongoDB and IndexedDB exercise the client queue after a simulated disconnect. Two saved device snapshots then produce and resolve a real conflict.
 * @dependsOn Express app, MongoMemoryServer, fake-indexeddb and client repositories
 * @usedBy npm test
 * @contract patient, prescription and change APIs
 * @status real
 */
import 'fake-indexeddb/auto';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { resetMemoryDb } from '../../../../server/src/memoryModel.js';
import bcrypt from 'bcryptjs';
import { createApp } from '../../../../server/src/app.js';
import { User } from '../../../../server/src/models/User.js';
import drugs from '../../../public/data/drugs.json' with { type: 'json' };

let server;
let base;
let client;

beforeAll(async () => {
  resetMemoryDb();
  await User.create({
    id: randomUUID(), email: 'offline@test.invalid', name: 'Demo Worker', role: 'worker',
    passwordHash: await bcrypt.hash('demo1234', 4),
  });
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
  vi.stubEnv('VITE_API_URL', base);
  vi.stubGlobal('navigator', { onLine: false });
  vi.stubGlobal('window', { Event: class {}, dispatchEvent() {} });
  client = {
    db: (await import('../../db/db.js')).db,
    session: await import('../../auth/session.js'),
    patients: await import('../../db/repos/patients.js'),
    edits: await import('../../db/repos/patientEdits.js'),
    clock: await import('../../db/repos/meta.js'),
    sync: await import('../syncService.js'),
    api: await import('../../services/apiClient.js'),
  };
}, 120000);

afterAll(async () => {
  if (client) await client.db.delete();
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  resetMemoryDb();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
}, 120000);

describe('offline client and API', () => {
  it('persists offline work, syncs it, and resolves a stale device edit', async () => {
    const login = await fetch(base + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'offline@test.invalid', password: 'demo1234' }),
    }).then((response) => response.json());
    await client.session.saveSession(login);
    const patient = await client.patients.createPatient({
      name: 'Offline Demo', dob: '1985-01-01', village: 'Example', allergies: [], conditions: [],
    }, login.user.id);
    const drug = drugs[0];
    const record = {
      id: randomUUID(), patientId: patient.id, source: 'manual', status: 'confirmed',
      createdBy: login.user.id, createdAt: new Date().toISOString(), version: 1,
      items: [{
        id: randomUUID(), rawText: drug.brand, resolvedDrugId: drug.drugId, brandName: drug.brand,
        salts: drug.salts, dose: { perTakeCount: 1, timesPerDay: 1, pattern: ['morning'], asNeeded: false },
        readConfidence: 1, candidates: [{ drugId: drug.drugId, label: drug.brand, score: 1 }], readStatus: 'confirmed',
      }],
    };
    const clock = await client.clock.nextDeviceClock();
    await client.db.transaction('rw', client.db.prescriptions, client.db.changes, async () => {
      await client.db.prescriptions.add(record);
      await client.db.changes.add({
        id: randomUUID(), entity: 'prescription', recordId: record.id, field: '*', value: record,
        op: 'create', ...clock, userId: login.user.id, baseVersion: 0,
        ts: record.createdAt, priority: 'normal', synced: false,
      });
    });
    await client.db.close();
    await client.db.open();
    expect(await client.patients.getPatient(patient.id)).toMatchObject({ village: 'Example' });
    expect(await client.db.prescriptions.get(record.id)).toMatchObject({ status: 'confirmed' });
    expect(await client.sync.syncNow()).toBe(false);

    vi.stubGlobal('navigator', { onLine: true });
    expect(await client.sync.syncNow()).toBe(true);
    const timeline = await client.api.apiRequest('/patients/' + patient.id + '/timeline');
    expect(timeline.prescriptions).toEqual(expect.arrayContaining([expect.objectContaining({ id: record.id })]));

    const oldSnapshot = { ...patient, fieldVersions: {} };
    const current = await client.patients.getPatient(patient.id);
    await client.db.meta.delete('deviceId');
    vi.stubGlobal('navigator', { onLine: false });
    await client.edits.queuePatientFields(current, { village: 'First device' }, login.user.id);
    vi.stubGlobal('navigator', { onLine: true });
    expect(await client.sync.syncNow()).toBe(true);
    await client.db.meta.delete('deviceId');
    vi.stubGlobal('navigator', { onLine: false });
    await client.edits.queuePatientFields(oldSnapshot, { village: 'Second device' }, login.user.id);
    vi.stubGlobal('navigator', { onLine: true });
    expect(await client.sync.syncNow()).toBe(true);
    const { conflicts } = await client.api.apiRequest('/conflicts');
    const conflict = conflicts.find((item) => item.recordId === patient.id && item.status === 'open');
    expect(conflict).toBeDefined();
    await client.api.apiRequest('/conflicts/' + conflict.id + '/resolve', {
      method: 'POST', body: JSON.stringify({ candidateIndex: 1 }),
    });
    expect(await client.sync.syncNow()).toBe(true);
    expect(await client.patients.getPatient(patient.id)).toMatchObject({ village: 'Second device' });
    expect(await client.api.apiRequest('/audit/verify/' + patient.id)).toMatchObject({ valid: true });
  }, 60000);
});
