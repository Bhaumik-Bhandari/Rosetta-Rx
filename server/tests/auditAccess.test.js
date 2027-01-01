/**
 * @file server/tests/auditAccess.test.js - Checks history verification access.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain History verification must follow patient visibility. These tests use fictional accounts and an isolated database to check access.
 * @dependsOn Jest, Supertest, MongoMemoryServer and the API app
 * @usedBy npm test --workspace server
 * @contract audit verification endpoint
 * @status real
 */
import { beforeAll, afterAll, describe, expect, it } from '@jest/globals';
import { resetMemoryDb } from '../src/memoryModel.js';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Patient } from '../src/models/Patient.js';
import { Share } from '../src/models/Share.js';
import { Change } from '../src/models/Change.js';
import { buildSafetyReport } from '../../client/src/engine/index.js';
import drugs from '../../client/public/data/drugs.json' with { type: 'json' };
import interactions from '../../client/public/data/interactions.json' with { type: 'json' };
import { seedCaregiverDemo } from '../src/seed/caregiverDemo.js';

const app = createApp();
let patient;
let tokens;

beforeAll(async () => {
  resetMemoryDb();
  const passwordHash = await bcrypt.hash('demo1234', 4);
  const users = {};
  for (const role of ['worker', 'patient', 'doctor', 'supervisor', 'other']) {
    users[role] = await User.create({
      id: randomUUID(), email: role + '@test.invalid', name: 'Demo ' + role,
      role: role === 'other' ? 'patient' : role, passwordHash,
    });
  }
  patient = await Patient.create({
    id: randomUUID(), name: 'Demo Patient', dob: '1980-01-01', village: 'Example',
    createdBy: users.worker.id, version: 1,
  });
  users.patient.patientId = patient.id;
  await users.patient.save();
  await Share.create({
    id: randomUUID(), patientId: patient.id, doctorId: users.doctor.id,
    createdBy: users.patient.id, createdAt: new Date().toISOString(),
  });
  tokens = {};
  for (const role of Object.keys(users)) {
    const login = await request(app).post('/api/auth/login').send({ email: users[role].email, password: 'demo1234' });
    tokens[role] = login.body.token;
  }
});

afterAll(async () => {
  resetMemoryDb();
});

describe('history verification access', () => {
  it('allows the owner, registering worker, shared doctor and supervisor', async () => {
    for (const role of ['patient', 'worker', 'doctor', 'supervisor']) {
      const response = await request(app).get('/api/audit/verify/' + patient.id)
        .set('Authorization', 'Bearer ' + tokens[role]);
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ valid: true, checked: 0 });
    }
  });

  it('rejects other accounts and missing patients without revealing history', async () => {
    const auth = { Authorization: 'Bearer ' + tokens.other };
    expect((await request(app).get('/api/audit/verify/' + patient.id).set(auth)).status).toBe(404);
    expect((await request(app).get('/api/audit/verify/' + randomUUID()).set(auth)).status).toBe(404);
    expect((await request(app).get('/api/audit/verify/' + patient.id)).status).toBe(401);
  });

  it('reconciles two offline edits and detects a broken history afterward', async () => {
    const headers = (role) => ({ Authorization: 'Bearer ' + tokens[role] });
    const snapshot = async (role) => (await request(app).get('/api/patients/' + patient.id).set(headers(role))).body.patient;
    const [workerCopy, patientCopy] = await Promise.all([snapshot('worker'), snapshot('patient')]);
    const makeChange = (copy, deviceId, value) => ({
      id: randomUUID(), entity: 'patient', recordId: copy.id, field: 'village',
      value, op: 'set', deviceId, lamport: 1,
      baseVersion: copy.fieldVersions?.village || 0, ts: new Date().toISOString(), priority: 'normal',
    });
    const workerEdit = makeChange(workerCopy, 'worker-device', 'First village');
    const patientEdit = makeChange(patientCopy, 'patient-device', 'Second village');
    const push = (role, change) => request(app).post('/api/sync/push').set(headers(role)).send({ changes: [change] });
    expect((await push('worker', workerEdit)).body.acked).toContain(workerEdit.id);
    const conflict = await push('patient', patientEdit);
    expect(conflict.body.conflicts).toHaveLength(1);
    await request(app).post('/api/conflicts/' + conflict.body.conflicts[0] + '/resolve')
      .set(headers('patient')).send({ candidateIndex: 1 }).expect(200);
    expect((await snapshot('worker')).village).toBe('Second village');
    expect((await snapshot('patient')).village).toBe('Second village');
    const verify = () => request(app).get('/api/audit/verify/' + patient.id).set(headers('patient'));
    expect((await verify()).body).toMatchObject({ valid: true, checked: 1 });
    await Change.updateOne({ id: workerEdit.id }, { hash: 'f'.repeat(64) });
    expect((await verify()).body).toMatchObject({ valid: false, brokenAt: workerEdit.id });
  });

  it('accepts a reviewed fictional prescription from the offline client', async () => {
    const drug = drugs[0];
    const record = {
      id: randomUUID(), patientId: patient.id, source: 'manual', status: 'confirmed',
      createdBy: patient.createdBy, createdAt: new Date().toISOString(), version: 1,
      items: [{
        id: randomUUID(), rawText: drug.brand, resolvedDrugId: drug.drugId,
        brandName: drug.brand, salts: drug.salts,
        dose: { perTakeCount: 1, timesPerDay: 1, pattern: ['morning'], asNeeded: false },
        readConfidence: 1, candidates: [{ drugId: drug.drugId, label: drug.brand, score: 1 }], readStatus: 'confirmed',
      }],
    };
    record.safety = buildSafetyReport([record], patient, { drugs, interactions });
    const auth = { Authorization: 'Bearer ' + tokens.worker };
    const saved = await request(app).post('/api/prescriptions').set(auth).send(record);
    expect(saved.status).toBe(201);
    const timeline = await request(app).get('/api/patients/' + patient.id + '/timeline').set(auth);
    expect(timeline.body.prescriptions).toEqual(expect.arrayContaining([expect.objectContaining({ id: record.id, status: 'confirmed' })]));
  });

  it('creates an offline patient before applying its queued edits', async () => {
    const auth = { Authorization: 'Bearer ' + tokens.worker };
    const stamp = new Date().toISOString();
    const copy = {
      id: randomUUID(), name: 'Offline Demo Patient', dob: '1985-01-01', village: 'Example',
      allergies: [], conditions: [], createdBy: patient.createdBy, createdAt: stamp, updatedAt: stamp, version: 1,
    };
    const created = await request(app).post('/api/patients').set(auth).send(copy);
    expect(created.status).toBe(201);
    const base = { entity: 'patient', recordId: copy.id, deviceId: randomUUID(), userId: copy.createdBy, ts: stamp, priority: 'normal' };
    const create = { ...base, id: randomUUID(), field: '*', value: copy, op: 'create', lamport: 1, baseVersion: 0 };
    const edit = { ...base, id: randomUUID(), field: 'village', value: 'Updated example', op: 'set', lamport: 2, baseVersion: 0 };
    const pushed = await request(app).post('/api/sync/push').set(auth).send({ changes: [create, edit] });
    expect(pushed.body.acked).toEqual([create.id, edit.id]);
    const repeated = await request(app).post('/api/sync/push').set(auth).send({ changes: [create, edit] });
    expect(repeated.body.acked).toEqual([create.id, edit.id]);
    const timeline = await request(app).get('/api/patients/' + copy.id + '/timeline').set(auth);
    expect(timeline.body.patient.village).toBe('Updated example');
    expect(timeline.body.changes).toHaveLength(2);
  });

  it('requires consent and limits caregiver access to the recipient until expiry or revocation', async () => {
    const recipient = await User.findOne({ email: 'other@test.invalid' });
    const ownProfile = await Patient.create({
      id: randomUUID(), name: 'Other Demo', dob: '1984-01-01', village: 'Example',
      createdBy: patient.createdBy, version: 1,
    });
    recipient.patientId = ownProfile.id;
    await recipient.save();
    const login = await request(app).post('/api/auth/login').send({ email: recipient.email, password: 'demo1234' });
    const owner = { Authorization: 'Bearer ' + tokens.patient };
    const caregiver = { Authorization: 'Bearer ' + login.body.token };
    const body = { email: recipient.email, expiresAt: new Date(Date.now() + 3600000).toISOString(), consent: true };
    expect((await request(app).post('/api/caregiver-shares').set(owner).send({ ...body, consent: false })).status).toBe(400);
    expect((await request(app).post('/api/caregiver-shares').set(owner).send({ ...body, expiresAt: new Date(0).toISOString() })).status).toBe(400);
    expect((await request(app).post('/api/caregiver-shares').set(owner).send({ ...body, email: 'patient@test.invalid' })).status).toBe(404);
    const granted = await request(app).post('/api/caregiver-shares').set(owner).send(body);
    expect(granted.status).toBe(201);
    const id = granted.body.share.id;
    const view = '/api/caregiver-shares/' + id + '/view';
    expect((await request(app).get(view).set(owner)).status).toBe(404);
    const shared = await request(app).get(view).set(caregiver);
    expect(shared.status).toBe(200);
    expect(shared.headers['cache-control']).toBe('no-store');
    expect(shared.body.patient.name).toBe(patient.name);
    expect((await request(app).get('/api/patients/' + patient.id + '/timeline').set(caregiver)).status).toBe(404);
    expect((await request(app).delete('/api/caregiver-shares/' + id).set(caregiver)).status).toBe(404);
    await Share.updateOne({ id }, { expiresAt: new Date(0).toISOString() });
    expect((await request(app).get(view).set(caregiver)).status).toBe(404);
    const renewed = await request(app).post('/api/caregiver-shares').set(owner).send(body);
    expect(renewed.body.share.id).toBe(id);
    await request(app).delete('/api/caregiver-shares/' + id).set(owner).expect(204);
    expect((await request(app).get(view).set(caregiver)).status).toBe(404);
    expect(await Share.countDocuments({ patientId: patient.id, doctorId: { $not: /^caregiver:/ } })).toBe(1);
  });

  it('seeds a separate caregiver demo account idempotently', async () => {
    await seedCaregiverDemo(patient.createdBy, await bcrypt.hash('demo1234', 4));
    await seedCaregiverDemo(patient.createdBy, await bcrypt.hash('demo1234', 4));
    const login = await request(app).post('/api/auth/login').send({ email: 'caregiver@demo.test', password: 'demo1234' });
    expect(login.status).toBe(200);
    expect(login.body.user.patientId).toBeTruthy();
    expect(login.body.user.patientId).not.toBe(patient.id);
    expect(await User.countDocuments({ email: 'caregiver@demo.test' })).toBe(1);
  });
});
