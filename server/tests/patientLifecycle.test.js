import { beforeAll, afterAll, beforeEach, describe, expect, it } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Patient } from '../src/models/Patient.js';
import { DeletedPatient } from '../src/models/DeletedPatient.js';

const app = createApp();
let mongo, token, otherToken, patient;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}, 120000);
beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  const hash = await bcrypt.hash('demo1234', 4);
  const owner = await User.create({ id: randomUUID(), email: 'owner@test.invalid', name: 'Owner', role: 'worker', passwordHash: hash });
  const other = await User.create({ id: randomUUID(), email: 'other@test.invalid', name: 'Other', role: 'worker', passwordHash: hash });
  patient = await Patient.create({ id: randomUUID(), name: 'Demo', dob: '1980-01-01', village: 'Example', createdBy: owner.id });
  token = (await request(app).post('/api/auth/login').send({ email: owner.email, password: 'demo1234' })).body.token;
  otherToken = (await request(app).post('/api/auth/login').send({ email: other.email, password: 'demo1234' })).body.token;
});
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
const auth = (value) => ({ Authorization: 'Bearer ' + value });

describe('patient lifecycle', () => {
  it('scopes updates, deletion and sync to the owner', async () => {
    await request(app).put('/api/patients/' + patient.id).set(auth(otherToken)).send({ name: 'Other' }).expect(404);
    await request(app).delete('/api/patients/' + patient.id).set(auth(otherToken)).expect(404);
    const change = { id: randomUUID(), entity: 'patient', recordId: patient.id, field: 'name', value: 'Changed',
      op: 'set', deviceId: randomUUID(), lamport: 1, baseVersion: 0, ts: new Date().toISOString(), priority: 'normal' };
    const result = await request(app).post('/api/sync/push').set(auth(otherToken)).send({ changes: [change] }).expect(200);
    expect(result.body.acked).toEqual([]);
    await request(app).put('/api/patients/' + patient.id).set(auth(token)).send({ caregiverName: 'Demo caregiver' }).expect(200);
    await request(app).delete('/api/patients/' + patient.id).set(auth(token)).expect(204);
    expect(await Patient.exists({ id: patient.id })).toBeNull();
    expect(await DeletedPatient.exists({ id: patient.id })).toBeTruthy();
    await request(app).post('/api/patients').set(auth(token)).send({ id: patient.id, name: 'Demo', dob: '1980-01-01', village: 'Example', allergies: [], conditions: [] }).expect(409);
  });
  it('requires consent for photo reading', async () => {
    await request(app).post('/api/read-photo').set(auth(token)).field('patientId', patient.id)
      .attach('image', Buffer.from('fictional'), { filename: 'demo.png', contentType: 'image/png' }).expect(400);
  });
});
import { Prescription } from '../src/models/Prescription.js';

it('updates a medicine status only for an authorized user and matching version', async () => {
  const itemId = randomUUID(), id = randomUUID();
  await Prescription.create({ id, patientId: patient.id, source: 'manual', status: 'confirmed',
    createdBy: patient.createdBy, version: 1, items: [{ id: itemId, rawText: 'TestDrugA',
      salts: [], dose: { perTakeCount: 1, timesPerDay: 1, asNeeded: false }, readStatus: 'confirmed', candidates: [], readConfidence: 1 }] });
  const url = '/api/prescriptions/' + id + '/status';
  await request(app).patch(url).set(auth(otherToken)).send({ itemId, status: 'stopped', baseVersion: 1 }).expect(404);
  const result = await request(app).patch(url).set(auth(token)).send({ itemId, status: 'stopped', baseVersion: 1 }).expect(200);
  expect(result.body.prescription.items[0].status).toBe('stopped');
  expect(result.body.prescription.safety.schedule).toEqual([]);
  await request(app).patch(url).set(auth(token)).send({ itemId, status: 'active', baseVersion: 1 }).expect(409);
});

it('requires consent and confirmed lines before storing an image', async () => {
  const image = { filename: 'demo.png', contentType: 'image/png' };
  await request(app).post('/api/uploads').set(auth(token)).field('patientId', patient.id)
    .field('consent', 'true').attach('image', Buffer.from('fictional'), image).expect(400);
  await request(app).post('/api/uploads').set(auth(otherToken)).field('patientId', patient.id)
    .field('consent', 'true').field('confirmed', 'true').attach('image', Buffer.from('fictional'), image).expect(404);
});
