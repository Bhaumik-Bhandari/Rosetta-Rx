/**
 * @file server/tests/api.test.js - Covers core server login, scoping, sync, booking, and audit flows.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain These integration tests call the real Express app against an in-memory MongoDB. They check the security and idempotency behaviors that form the server's minimum useful prototype.
 * @dependsOn Supertest, MongoMemoryServer, server app and models
 * @usedBy npm test --workspace server
 * @contract docs/CONTRACTS.md
 * @status real
 * @nextOwner B
 */
import { beforeAll, afterAll, beforeEach, describe, expect, it } from '@jest/globals';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Patient } from '../src/models/Patient.js';
import { Appointment } from '../src/models/Appointment.js';
import { Notification } from '../src/models/Notification.js';

const app = createApp();
let mongo;
let worker;
let patient;
let token;
let supervisorToken;

beforeAll(async () => {
  const downloadDir = resolve(dirname(fileURLToPath(import.meta.url)), '../.cache/mongodb-binaries');
  mongo = await MongoMemoryServer.create({ binary: { downloadDir } });
  await mongoose.connect(mongo.getUri());
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  const hash = await bcrypt.hash('demo1234', 4);
  worker = await User.create({ id: randomUUID(), email: 'worker@test.invalid', name: 'Demo Worker', role: 'worker', passwordHash: hash });
  const supervisor = await User.create({ id: randomUUID(), email: 'supervisor@test.invalid', name: 'Demo Supervisor', role: 'supervisor', passwordHash: hash });
  const patientUser = await User.create({ id: randomUUID(), email: 'patient@test.invalid', name: 'Demo Patient', role: 'patient', passwordHash: hash });
  patient = await Patient.create({ id: randomUUID(), name: 'Demo Patient', dob: '1980-01-01', village: 'Example', allergies: [], conditions: [], createdBy: worker.id, version: 1, fieldVersions: {} });
  patientUser.patientId = patient.id;
  await patientUser.save();
  const login = await request(app).post('/api/auth/login').send({ email: worker.email, password: 'demo1234' });
  token = login.body.token;
  const supervisorLogin = await request(app).post('/api/auth/login').send({ email: supervisor.email, password: 'demo1234' });
  supervisorToken = supervisorLogin.body.token;
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe('server API', () => {
  it('serves health and logs in with a seeded-style demo account', async () => {
    expect((await request(app).get('/api/health')).body.status).toBe('ok');
    const response = await request(app).get('/api/me').set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe('worker');
  });

  it('scopes worker patient lists to records they registered', async () => {
    await Patient.create({ id: randomUUID(), name: 'Other Demo', dob: '1981-01-01', village: 'Other', allergies: [], conditions: [], createdBy: randomUUID(), version: 1 });
    const response = await request(app).get('/api/patients').set('Authorization', `Bearer ${token}`);
    expect(response.body.patients).toHaveLength(1);
    expect(response.body.patients[0].id).toBe(patient.id);
  });

  it('acknowledges the same sync change twice without creating a second history entry', async () => {
    const change = { id: randomUUID(), entity: 'patient', recordId: patient.id, field: 'village', value: 'New Place', op: 'set', deviceId: randomUUID(), userId: worker.id, lamport: 1, baseVersion: 0, ts: new Date().toISOString(), priority: 'normal' };
    const send = () => request(app).post('/api/sync/push').set('Authorization', `Bearer ${token}`).send({ changes: [change] });
    expect((await send()).body.acked).toContain(change.id);
    expect((await send()).body.acked).toContain(change.id);
    const { Change } = await import('../src/models/Change.js');
    expect(await Change.countDocuments({ id: change.id })).toBe(1);
  });

  it('creates a human-resolved conflict for concurrent changes to the same field', async () => {
    const send = (id, value, lamport) => request(app).post('/api/sync/push').set('Authorization', `Bearer ${token}`).send({ changes: [{ id, entity: 'patient', recordId: patient.id, field: 'village', value, op: 'set', deviceId: randomUUID(), userId: worker.id, lamport, baseVersion: 0, ts: new Date().toISOString(), priority: 'normal' }] });
    expect((await send(randomUUID(), 'First Village', 1)).body.acked).toHaveLength(1);
    const second = await send(randomUUID(), 'Second Village', 2);
    expect(second.body.conflicts).toHaveLength(1);
    expect((await request(app).get('/api/conflicts').set('Authorization', `Bearer ${token}`)).body.conflicts).toHaveLength(1);
  });

  it('merges edits to different fields and detects a tampered history entry', async () => {
    const send = (field, value) => request(app).post('/api/sync/push').set('Authorization', `Bearer ${token}`).send({ changes: [{ id: randomUUID(), entity: 'patient', recordId: patient.id, field, value, op: 'set', deviceId: randomUUID(), userId: worker.id, lamport: 1, baseVersion: 0, ts: new Date().toISOString(), priority: 'normal' }] });
    expect((await send('name', 'Updated Demo')).body.acked).toHaveLength(1);
    expect((await send('village', 'Updated Village')).body.acked).toHaveLength(1);
    const { Change } = await import('../src/models/Change.js');
    const change = await Change.findOne({ patientId: patient.id });
    expect((await request(app).get(`/api/audit/verify/${patient.id}`).set('Authorization', `Bearer ${token}`)).body.valid).toBe(true);
    await request(app).post(`/api/demo/tamper/${change.id}`).set('Authorization', `Bearer ${supervisorToken}`).expect(200);
    expect((await request(app).get(`/api/audit/verify/${patient.id}`).set('Authorization', `Bearer ${token}`)).body.valid).toBe(false);
  });

  it('rejects a second appointment for the same doctor and start time', async () => {
    const doctor = await User.create({ id: randomUUID(), email: 'doctor@test.invalid', name: 'Demo Doctor', role: 'doctor', passwordHash: await bcrypt.hash('demo1234', 4) });
    const patientLogin = await request(app).post('/api/auth/login').send({ email: 'patient@test.invalid', password: 'demo1234' });
    const body = { doctorId: doctor.id, slotStart: '2026-12-23T08:00:00.000Z', slotEnd: '2026-12-23T08:30:00.000Z', mode: 'inperson' };
    const auth = { Authorization: `Bearer ${patientLogin.body.token}` };
    expect((await request(app).post('/api/appointments').set(auth).send(body)).status).toBe(201);
    expect((await request(app).post('/api/appointments').set(auth).send(body)).status).toBe(409);
    expect(await Appointment.countDocuments()).toBe(1);
    expect(await Notification.countDocuments({ userId: doctor.id })).toBe(1);
  });
});
