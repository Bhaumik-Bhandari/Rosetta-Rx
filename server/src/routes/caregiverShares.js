/**
 * @file server/src/routes/caregiverShares.js - Manages consented caregiver views.
 * @explain Patients can grant and revoke an online, read-only view for another demo patient account. Every view checks consent and expiry on the server.
 * @dependsOn Share, Patient, Prescription, User and auth middleware
 * @usedBy server/src/app.js
 * @contract additive caregiver API in docs/CONTRACTS.md
 * @status real
 */
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { Share } from '../models/Share.js';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { Change } from '../models/Change.js';
import { User } from '../models/User.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';

export const caregiverSharesRouter = Router();
caregiverSharesRouter.use('/caregiver-shares', (_request, response, next) => {
  response.set('Cache-Control', 'no-store');
  next();
}, authenticate, requireRole('patient'));
caregiverSharesRouter.use('/caregiver-shares', (request, response, next) => {
  if (!request.user.patientId) return notFound(response);
  return next();
});

const notFound = (response) => response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Caregiver access not found.' } });
const invalid = (response) => response.status(400).json({ error: { code: 'INVALID_CONSENT', message: 'A recipient, future expiry and explicit consent are required.' } });
const active = () => ({ kind: 'caregiver', consentedAt: { $type: 'string' }, expiresAt: { $gt: new Date().toISOString() } });

function summarizeScheduledToday(prescriptions) {
  const scheduledToday = prescriptions.reduce((total, record) => {
    const schedule = Array.isArray(record.safety?.schedule) ? record.safety.schedule : [];
    return total + schedule.length;
  }, 0);
  // Dose logs stay on the patient device, so server caregiver views report scheduled doses not recorded on the server.
  return {
    scheduledToday,
    notRecordedToday: scheduledToday,
  };
}

caregiverSharesRouter.post('/caregiver-shares', async (request, response, next) => {
  try {
    const { email, expiresAt, consent } = request.body || {};
    if (typeof email !== 'string' || typeof expiresAt !== 'string' || consent !== true) return invalid(response);
    const expiry = new Date(expiresAt);
    if (!Number.isFinite(expiry.getTime()) || expiry.toISOString() !== expiresAt || expiry <= new Date()) return invalid(response);
    const [patient, recipient] = await Promise.all([
      Patient.findOne({ id: request.user.patientId }),
      User.findOne({ email: email.trim().toLowerCase(), role: 'patient' }),
    ]);
    if (!patient || !recipient?.patientId || recipient.id === request.user.id) return notFound(response);

    // The existing unique index uses doctorId. Reserve a separate namespace for
    // caregiver keys so legacy doctor grants and their index remain unchanged.
    const recipientKey = 'caregiver:' + recipient.id;
    const now = new Date().toISOString();
    const share = await Share.findOneAndUpdate(
      { patientId: patient.id, doctorId: recipientKey, kind: 'caregiver' },
      {
        $setOnInsert: { id: randomUUID(), createdBy: request.user.id, createdAt: now, caregiverId: recipient.id },
        $set: { consentedAt: now, expiresAt },
      },
      { upsert: true, new: true, runValidators: true },
    );
    return response.status(201).json({ share: { id: share.id, patientId: share.patientId, expiresAt: share.expiresAt } });
  } catch (error) { return next(error); }
});

caregiverSharesRouter.get('/caregiver-shares', async (request, response, next) => {
  try {
    const [outgoing, incoming] = await Promise.all([
      Share.find({ kind: 'caregiver', patientId: request.user.patientId, createdBy: request.user.id }).lean(),
      Share.find({ ...active(), caregiverId: request.user.id }).lean(),
    ]);
    const recipients = await User.find({ id: { $in: outgoing.map((share) => share.caregiverId) } }).select('id name email').lean();
    const patients = await Patient.find({ id: { $in: incoming.map((share) => share.patientId) } }).select('id name').lean();
    return response.json({
      outgoing: outgoing.map((share) => ({
        id: share.id, expiresAt: share.expiresAt, consentedAt: share.consentedAt,
        recipient: recipients.find((user) => user.id === share.caregiverId)?.email || '',
      })),
      incoming: incoming.map((share) => ({
        id: share.id, expiresAt: share.expiresAt,
        patientName: patients.find((patient) => patient.id === share.patientId)?.name || '',
      })),
    });
  } catch (error) { return next(error); }
});

caregiverSharesRouter.delete('/caregiver-shares/:id', async (request, response, next) => {
  try {
    const result = await Share.deleteOne({
      id: request.params.id, kind: 'caregiver', patientId: request.user.patientId, createdBy: request.user.id,
    });
    return result.deletedCount ? response.status(204).end() : notFound(response);
  } catch (error) { return next(error); }
});

caregiverSharesRouter.get('/caregiver-shares/:id/view', async (request, response, next) => {
  try {
    const share = await Share.findOne({ id: request.params.id, caregiverId: request.user.id, ...active() }).lean();
    if (!share) return notFound(response);
    const patient = await Patient.findOne({ id: share.patientId }).select('name updatedAt').lean();
    if (!patient) return notFound(response);
    const [prescriptions, latestChange] = await Promise.all([
      Prescription.find({ patientId: share.patientId, status: 'confirmed' })
        .select('id items safety createdAt').sort({ createdAt: -1 }).lean(),
      Change.find({ patientId: share.patientId }).sort({ cursor: -1 }).limit(1).lean(),
    ]);
    // Recheck after reading so a revoked or expired grant cannot return a view.
    if (!await Share.exists({ id: share.id, caregiverId: request.user.id, ...active() })) return notFound(response);
    const lastSyncedAt = latestChange[0]?.ts || patient.updatedAt || null;
    return response.json({
      patient: { name: patient.name },
      prescriptions: prescriptions.map(({ id, items, safety, createdAt }) => ({ id, items, safety, createdAt })),
      dailySummary: summarizeScheduledToday(prescriptions),
      lastSyncedAt,
      expiresAt: share.expiresAt,
    });
  } catch (error) { return next(error); }
});
