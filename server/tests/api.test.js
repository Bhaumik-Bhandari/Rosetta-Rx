/**
 * @file server/tests/api.test.js - Covers core server login, scoping, sync, booking, audit, and security flows.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain These integration tests call the real Express app against the in-memory store (no external binary download required). They check scoping, idempotency, conflict detection, tamper detection, double-booking, and cross-user access refusal.
 * @dependsOn Supertest, server app, memoryModel and models
 * @usedBy npm test --workspace rosetta-rx-server
 * @contract docs/CONTRACTS.md
 * @status real
 * @nextOwner B
 */
import { beforeEach, describe, expect, it } from '@jest/globals';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { resetMemoryDb } from '../src/memoryModel.js';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Patient } from '../src/models/Patient.js';
import { Appointment } from '../src/models/Appointment.js';
import { Notification } from '../src/models/Notification.js';
import { Change } from '../src/models/Change.js';

const app = createApp();
let worker;
let patient;
let otherPatient;
let token;
let patientToken;
let otherPatientToken;
let supervisorToken;

beforeEach(async () => {
  resetMemoryDb();
  const hash = await bcrypt.hash('demo1234', 4);
  worker = await User.create({ id: randomUUID(), email: 'worker@test.invalid', name: 'Demo Worker', role: 'worker', passwordHash: hash });
  const supervisor = await User.create({ id: randomUUID(), email: 'supervisor@test.invalid', name: 'Demo Supervisor', role: 'supervisor', passwordHash: hash });
  const patientUser = await User.create({ id: randomUUID(), email: 'patient@test.invalid', name: 'Demo Patient', role: 'patient', passwordHash: hash });
  const otherPatientUser = await User.create({ id: randomUUID(), email: 'other@test.invalid', name: 'Other Patient', role: 'patient', passwordHash: hash });
  patient = await Patient.create({ id: randomUUID(), name: 'Demo Patient', dob: '1980-01-01', village: 'Example', allergies: [], conditions: [], createdBy: worker.id, version: 1, fieldVersions: {} });
  otherPatient = await Patient.create({ id: randomUUID(), name: 'Other Demo', dob: '1981-01-01', village: 'Other', allergies: [], conditions: [], createdBy: randomUUID(), version: 1, fieldVersions: {} });
  patientUser.patientId = patient.id;
  otherPatientUser.patientId = otherPatient.id;
  await patientUser.save();
  await otherPatientUser.save();
  token = (await request(app).post('/api/auth/login').send({ email: worker.email, password: 'demo1234' })).body.token;
  patientToken = (await request(app).post('/api/auth/login').send({ email: patientUser.email, password: 'demo1234' })).body.token;
  otherPatientToken = (await request(app).post('/api/auth/login').send({ email: otherPatientUser.email, password: 'demo1234' })).body.token;
  supervisorToken = (await request(app).post('/api/auth/login').send({ email: supervisor.email, password: 'demo1234' })).body.token;
});

describe('server API', () => {
  it('serves health and logs in with a seeded-style demo account', async () => {
    expect((await request(app).get('/api/health')).body.status).toBe('ok');
    const response = await request(app).get('/api/me').set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe('worker');
  });

  it('scopes worker patient lists to records they registered', async () => {
    const response = await request(app).get('/api/patients').set('Authorization', `Bearer ${token}`);
    expect(response.body.patients).toHaveLength(1);
    expect(response.body.patients[0].id).toBe(patient.id);
  });

  it('refuses access to another user patient, audit verify, sync push, and sync pull', async () => {
    const pushOther = await request(app).post('/api/sync/push').set('Authorization', `Bearer ${patientToken}`).send({
      changes: [{ id: randomUUID(), entity: 'patient', recordId: otherPatient.id, field: 'village', value: 'Hijacked', op: 'set', deviceId: randomUUID(), userId: 'ignored', lamport: 1, baseVersion: 0, ts: new Date().toISOString(), priority: 'normal' }],
    });
    expect(pushOther.body.acked).toHaveLength(0);
    expect((await Patient.findOne({ id: otherPatient.id })).village).toBe('Other');

    // Create a legitimate change on patient's own record
    const ownChangeId = randomUUID();
    const pushOwn = await request(app).post('/api/sync/push').set('Authorization', `Bearer ${patientToken}`).send({
      changes: [{ id: ownChangeId, entity: 'patient', recordId: patient.id, field: 'village', value: 'Own Village', op: 'set', deviceId: randomUUID(), userId: 'ignored', lamport: 1, baseVersion: 0, ts: new Date().toISOString(), priority: 'normal' }],
    });
    expect(pushOwn.body.acked).toContain(ownChangeId);

    // Other patient cannot read patient's record, verify its audit chain, or pull its changes
    expect((await request(app).get(`/api/patients/${patient.id}`).set('Authorization', `Bearer ${otherPatientToken}`)).status).toBe(404);
    expect((await request(app).get(`/api/audit/verify/${patient.id}`).set('Authorization', `Bearer ${otherPatientToken}`)).status).toBe(404);
    const pulledByOther = await request(app).get('/api/sync/pull?since=0').set('Authorization', `Bearer ${otherPatientToken}`);
    expect(pulledByOther.status).toBe(200);
    expect(pulledByOther.body.changes).toHaveLength(0);
  });

  it('acknowledges the same sync change twice without creating a second history entry', async () => {
    const change = { id: randomUUID(), entity: 'patient', recordId: patient.id, field: 'village', value: 'New Place', op: 'set', deviceId: randomUUID(), userId: worker.id, lamport: 1, baseVersion: 0, ts: new Date().toISOString(), priority: 'normal' };
    const send = () => request(app).post('/api/sync/push').set('Authorization', `Bearer ${token}`).send({ changes: [change] });
    expect((await send()).body.acked).toContain(change.id);
    expect((await send()).body.acked).toContain(change.id);
    expect(await Change.countDocuments({ id: change.id })).toBe(1);
  });

  it('creates a human-resolved conflict for concurrent changes to the same field', async () => {
    const send = (id, value, lamport) => request(app).post('/api/sync/push').set('Authorization', `Bearer ${token}`).send({ changes: [{ id, entity: 'patient', recordId: patient.id, field: 'village', value, op: 'set', deviceId: randomUUID(), userId: worker.id, lamport, baseVersion: 0, ts: new Date().toISOString(), priority: 'normal' }] });
    expect((await send(randomUUID(), 'First Village', 1)).body.acked).toHaveLength(1);
    const second = await send(randomUUID(), 'Second Village', 2);
    expect(second.body.conflicts).toHaveLength(1);
    const listed = await request(app).get('/api/conflicts').set('Authorization', `Bearer ${token}`);
    expect(listed.body.conflicts).toHaveLength(1);
    const resolved = await request(app).post(`/api/conflicts/${second.body.conflicts[0]}/resolve`).set('Authorization', `Bearer ${token}`).send({ candidateIndex: 1 });
    expect(resolved.status).toBe(200);
    expect(resolved.body.conflict).toMatchObject({ status: 'resolved', resolvedValue: 'Second Village' });
    const refreshed = await request(app).get(`/api/patients/${patient.id}`).set('Authorization', `Bearer ${token}`);
    expect(refreshed.body.patient.village).toBe('Second Village');
    expect((await request(app).get(`/api/patients/${patient.id}/timeline`).set('Authorization', `Bearer ${token}`)).body.patient.village).toBe('Second Village');
  });

  it('prevents sync access to another worker’s patient and history', async () => {
    const other = await Patient.create({ id: randomUUID(), name: 'Other Demo', dob: '1981-01-01', village: 'Other', allergies: [], conditions: [], createdBy: randomUUID(), version: 1 });
    const change = { id: randomUUID(), entity: 'patient', recordId: other.id, field: 'village', value: 'Changed', op: 'set', deviceId: randomUUID(), userId: worker.id, lamport: 1, baseVersion: 0, ts: new Date().toISOString(), priority: 'normal' };
    const auth = { Authorization: `Bearer ${token}` };
    const rejected = await request(app).post('/api/sync/push').set(auth).send({ changes: [change] });
    expect(rejected.body.acked).toEqual([]);
    expect((await Patient.findOne({ id: other.id })).village).toBe('Other');
    const supervisorAuth = { Authorization: `Bearer ${supervisorToken}` };
    await request(app).post('/api/sync/push').set(supervisorAuth).send({ changes: [change] }).expect(200);
    const pull = await request(app).get('/api/sync/pull').set(auth);
    expect(pull.body.changes).toEqual([]);
  });

  it('merges edits to different fields and detects a tampered history entry', async () => {
    const send = (field, value) => request(app).post('/api/sync/push').set('Authorization', `Bearer ${token}`).send({ changes: [{ id: randomUUID(), entity: 'patient', recordId: patient.id, field, value, op: 'set', deviceId: randomUUID(), userId: worker.id, lamport: 1, baseVersion: 0, ts: new Date().toISOString(), priority: 'normal' }] });
    expect((await send('name', 'Updated Demo')).body.acked).toHaveLength(1);
    expect((await send('village', 'Updated Village')).body.acked).toHaveLength(1);
    const change = await Change.findOne({ patientId: patient.id });
    expect((await request(app).get(`/api/audit/verify/${patient.id}`).set('Authorization', `Bearer ${token}`)).body.valid).toBe(true);
    await request(app).post(`/api/demo/tamper/${change.id}`).set('Authorization', `Bearer ${supervisorToken}`).expect(200);
    expect((await request(app).get(`/api/audit/verify/${patient.id}`).set('Authorization', `Bearer ${token}`)).body.valid).toBe(false);
  });

  it('rejects a second appointment for the same doctor and start time', async () => {
    const doctor = await User.create({ id: randomUUID(), email: 'doctor@test.invalid', name: 'Demo Doctor', role: 'doctor', passwordHash: await bcrypt.hash('demo1234', 4) });
    const otherDoctor = await User.create({ id: randomUUID(), email: 'doctor2@test.invalid', name: 'Other Doctor', role: 'doctor', passwordHash: await bcrypt.hash('demo1234', 4) });
    const doctorToken = (await request(app).post('/api/auth/login').send({ email: doctor.email, password: 'demo1234' })).body.token;
    const otherDoctorToken = (await request(app).post('/api/auth/login').send({ email: otherDoctor.email, password: 'demo1234' })).body.token;
    const body = { doctorId: doctor.id, slotStart: '2026-12-23T08:00:00.000Z', slotEnd: '2026-12-23T08:30:00.000Z', mode: 'inperson' };
    const auth = { Authorization: `Bearer ${patientToken}` };
    expect((await request(app).post('/api/appointments').set(auth).send(body)).status).toBe(201);
    expect((await request(app).post('/api/appointments').set(auth).send(body)).status).toBe(409);
    expect(await Appointment.countDocuments()).toBe(1);
    expect(await Notification.countDocuments({ userId: doctor.id })).toBe(1);
    expect((await request(app).get(`/api/patients/${patient.id}`).set('Authorization', `Bearer ${doctorToken}`)).status).toBe(200);
    expect((await request(app).get(`/api/patients/${patient.id}`).set('Authorization', `Bearer ${otherDoctorToken}`)).status).toBe(404);
    expect((await request(app).get(`/api/doctors/${doctor.id}/slots?date=.*`).set(auth)).status).toBe(400);
  });

  it('supports caregiver invite, listing, instant withdrawal, and cross-user isolation', async () => {
    const pAuth = { Authorization: `Bearer ${patientToken}` };
    const otherAuth = { Authorization: `Bearer ${otherPatientToken}` };

    // Self-invite is refused
    expect((await request(app).post('/api/family').set(pAuth).send({ email: 'patient@test.invalid' })).status).toBe(400);

    // Invite worker account as caregiver
    const created = await request(app).post('/api/family').set(pAuth).send({ email: 'worker@test.invalid' });
    expect(created.status).toBe(201);
    const grantId = created.body.grant.id;
    expect(created.body.grant.withdrawnAt).toBeNull();

    // Patient sees the active grant
    const listed = await request(app).get('/api/family').set(pAuth);
    expect(listed.status).toBe(200);
    expect(listed.body.grants).toHaveLength(1);

    // Another patient cannot withdraw someone else's grant
    expect((await request(app).delete(`/api/family/${grantId}`).set(otherAuth)).status).toBe(404);

    // Owning patient withdraws instantly
    const withdrawn = await request(app).delete(`/api/family/${grantId}`).set(pAuth);
    expect(withdrawn.status).toBe(200);
    expect(withdrawn.body.grant.withdrawnAt).toBeTruthy();
  });

  it('restricts supervisor dashboard to supervisor role', async () => {
    const sup = await request(app).get('/api/supervisor/dashboard').set('Authorization', `Bearer ${supervisorToken}`);
    expect(sup.status).toBe(200);
    expect(sup.body.patients).toBe(2);
    expect((await request(app).get('/api/supervisor/dashboard').set('Authorization', `Bearer ${patientToken}`)).status).toBe(403);
  });
});

