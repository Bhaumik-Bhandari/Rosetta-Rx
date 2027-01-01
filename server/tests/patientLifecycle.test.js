import { beforeEach, describe, expect, it } from '@jest/globals';
import request from 'supertest';
import { resetMemoryDb } from '../src/memoryModel.js';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Patient } from '../src/models/Patient.js';
import { DeletedPatient } from '../src/models/DeletedPatient.js';

const app = createApp();
let token, otherToken, patient;
beforeEach(async () => {
  resetMemoryDb();
  const hash = await bcrypt.hash('demo1234', 4);
  const owner = await User.create({ id: randomUUID(), email: 'owner@test.invalid', name: 'Owner', role: 'worker', passwordHash: hash });
  const other = await User.create({ id: randomUUID(), email: 'other@test.invalid', name: 'Other', role: 'worker', passwordHash: hash });
  patient = await Patient.create({ id: randomUUID(), name: 'Demo', dob: '1980-01-01', village: 'Example', createdBy: owner.id });
  token = (await request(app).post('/api/auth/login').send({ email: owner.email, password: 'demo1234' })).body.token;
  otherToken = (await request(app).post('/api/auth/login').send({ email: other.email, password: 'demo1234' })).body.token;
});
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

import { Slot } from '../src/models/Slot.js';
import { Appointment } from '../src/models/Appointment.js';
import { VisitNote } from '../src/models/VisitNote.js';

it('deletes linked data and prevents a stale device from restoring a deleted account', async () => {
  const user = await User.create({ id: randomUUID(), email: 'linked@test.invalid', name: 'Linked',
    role: 'patient', patientId: patient.id, passwordHash: await bcrypt.hash('demo1234', 4) });
  const login = await request(app).post('/api/auth/login').send({ email: user.email, password: 'demo1234' }).expect(200);
  await VisitNote.create({ id: randomUUID(), patientId: patient.id, note: 'Fictional note',
    sharedConsentAt: new Date().toISOString(), confirmedAt: new Date().toISOString(), createdBy: user.id });
  await request(app).delete('/api/privacy/account').set(auth(login.body.token))
    .send({ confirm: 'DELETE', password: 'demo1234' }).expect(200);
  expect(await Patient.exists({ id: patient.id })).toBeNull();
  expect(await VisitNote.countDocuments({ patientId: patient.id })).toBe(0);
  expect(await DeletedPatient.exists({ id: patient.id })).toBeTruthy();
  await request(app).get('/api/patients').set(auth(login.body.token)).expect(401);
  await request(app).post('/api/patients').set(auth(token)).send({
    id: patient.id, name: 'Demo', dob: '1980-01-01', village: 'Example', allergies: [], conditions: []
  }).expect(409);
  const deleted = await request(app).get('/api/deleted-patients').set(auth(token)).expect(200);
  expect(deleted.body.ids).toContain(patient.id);
});

it('books only available slots and rejects double booking', async () => {
  const doctor = await User.create({ id: randomUUID(), email: 'doctor@test.invalid', name: 'Demo Doctor',
    role: 'doctor', passwordHash: await bcrypt.hash('demo1234', 4) });
  const start = new Date(Date.now() + 86400000).toISOString();
  const end = new Date(Date.parse(start) + 1800000).toISOString();
  await Slot.create({ doctorId: doctor.id, start, end, mode: 'inperson' });
  const slots = await request(app).get('/api/slots').set(auth(token)).expect(200);
  expect(slots.body.slots).toEqual(expect.arrayContaining([expect.objectContaining({ doctorId: doctor.id, start })]));
  const body = { patientId: patient.id, doctorId: doctor.id, slot: start };
  await request(app).post('/api/appointments').set(auth(otherToken)).send(body).expect(404);
  const booking = await request(app).post('/api/appointments').set(auth(token)).send(body).expect(201);
  await request(app).post('/api/appointments').set(auth(token)).send(body).expect(409);
  const doctorLogin = await request(app).post('/api/auth/login').send({ email: doctor.email, password: 'demo1234' });
  const doctorAuth = auth(doctorLogin.body.token);
  const doctorPatients = await request(app).get('/api/patients').set(doctorAuth).expect(200);
  expect(doctorPatients.body.patients).toEqual([]);
  await request(app).get('/api/patients/' + patient.id + '/timeline').set(doctorAuth).expect(404);
  const doctorBookings = await request(app).get('/api/appointments').set(doctorAuth).expect(200);
  expect(doctorBookings.body.appointments).toEqual([]);
  await request(app).put('/api/appointments/' + booking.body.appointment.id).set(auth(otherToken)).send({ status: 'cancelled' }).expect(404);
  await request(app).put('/api/appointments/' + booking.body.appointment.id).set(auth(token)).send({ status: 'cancelled' }).expect(200);
  expect(await Appointment.countDocuments()).toBe(1);
});

it('syncs confirmed visit notes once, rejects edits and scopes access', async () => {
  const now = new Date().toISOString();
  const note = { id: randomUUID(), patientId: patient.id, note: 'Fictional visit note',
    changes: [], sharedConsentAt: now, confirmedAt: now };
  const change = { id: randomUUID(), entity: 'note', recordId: note.id, field: '*', value: note,
    op: 'create', deviceId: randomUUID(), userId: patient.createdBy, lamport: 1, baseVersion: 0, ts: now, priority: 'normal' };
  const push = (c, bearer) => request(app).post('/api/sync/push').set(auth(bearer)).send({ changes: [c] }).expect(200);
  expect((await push(change, otherToken)).body.acked).toEqual([]);
  expect((await push(change, token)).body.acked).toEqual([change.id]);
  expect((await push(change, token)).body.acked).toEqual([change.id]);
  const edit = { ...change, id: randomUUID(), value: { ...note, note: 'Edited' } };
  expect((await push(edit, token)).body.acked).toEqual([]);
  await request(app).get('/api/visit-notes?patientId=' + patient.id).set(auth(otherToken)).expect(404);
  const notes = await request(app).get('/api/visit-notes?patientId=' + patient.id).set(auth(token)).expect(200);
  expect(notes.body.notes[0].note).toBe('Fictional visit note');
  expect(await VisitNote.countDocuments()).toBe(1);
  const audit = await request(app).get('/api/audit/verify/' + patient.id).set(auth(token)).expect(200);
  expect(audit.body.valid).toBe(true);
  await request(app).delete('/api/patients/' + patient.id).set(auth(token)).expect(204);
  expect(await VisitNote.countDocuments()).toBe(0);
});
