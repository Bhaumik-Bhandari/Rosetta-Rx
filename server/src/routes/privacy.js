/** @file server/src/routes/privacy.js - Consent management, access logs, and account deletion endpoints. @owner A @author A (written with AI assistance) @explain Enforces authenticated ownership checks for viewing/updating consent records, inspecting scrubbed access logs, and deleting an account plus all linked patient data after password and typed DELETE confirmation. @dependsOn User, Patient, Prescription, Change, Conflict, Appointment, Share, Notification, FamilyAccess, ConsentRecord, AccessLog models @usedBy server/src/app.js @contract Agent Guide F15 @status real */
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { authenticate } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { Change } from '../models/Change.js';
import { Conflict } from '../models/Conflict.js';
import { Appointment } from '../models/Appointment.js';
import { Share } from '../models/Share.js';
import { Notification } from '../models/Notification.js';
import { FamilyAccess } from '../models/FamilyAccess.js';
import { ConsentRecord, CONSENT_PURPOSES } from '../models/ConsentRecord.js';
import { AccessLog } from '../models/AccessLog.js';
import { recordAccessLog } from '../services/accessLog.js';

export const privacyRouter = Router();
privacyRouter.use(authenticate);

privacyRouter.get('/privacy/consents', async (request, response, next) => {
  try {
    const records = await ConsentRecord.find({ userId: request.user.id }).lean();
    const byPurpose = new Map(records.map((entry) => [entry.purpose, entry]));
    const consents = CONSENT_PURPOSES.map((purpose) => {
      const saved = byPurpose.get(purpose);
      return saved || {
        id: null,
        userId: request.user.id,
        patientId: request.user.patientId || null,
        purpose,
        granted: false,
        updatedAt: null,
        withdrawnAt: null,
      };
    });
    return response.json({ consents });
  } catch (error) { return next(error); }
});

privacyRouter.post('/privacy/consents', async (request, response, next) => {
  try {
    const purpose = String(request.body?.purpose || '').trim();
    if (!CONSENT_PURPOSES.includes(purpose)) {
      return response.status(400).json({ error: { code: 'INVALID_PURPOSE', message: 'Unsupported consent purpose.' } });
    }
    if (typeof request.body?.granted !== 'boolean') {
      return response.status(400).json({ error: { code: 'INVALID_CONSENT', message: 'Consent granted must be true or false.' } });
    }
    const granted = request.body.granted;
    const now = new Date().toISOString();
    const existing = await ConsentRecord.findOne({ userId: request.user.id, purpose });
    let record;
    if (existing) {
      existing.granted = granted;
      existing.updatedAt = now;
      existing.withdrawnAt = granted ? null : now;
      await existing.save();
      record = existing.toObject();
    } else {
      const created = await ConsentRecord.create({
        id: randomUUID(),
        userId: request.user.id,
        patientId: request.user.patientId || null,
        purpose,
        granted,
        updatedAt: now,
        withdrawnAt: granted ? null : now,
      });
      record = created.toObject();
    }
    await recordAccessLog({
      actor: request.user,
      patientId: request.user.patientId || null,
      action: granted ? 'consent_granted' : 'consent_withdrawn',
      targetId: record.id,
      detail: purpose,
    });
    return response.json({ consent: record });
  } catch (error) { return next(error); }
});

privacyRouter.delete('/privacy/consents/:purpose', async (request, response, next) => {
  try {
    const purpose = String(request.params.purpose || '').trim();
    if (!CONSENT_PURPOSES.includes(purpose)) {
      return response.status(400).json({ error: { code: 'INVALID_PURPOSE', message: 'Unsupported consent purpose.' } });
    }
    const existing = await ConsentRecord.findOne({ userId: request.user.id, purpose });
    const now = new Date().toISOString();
    if (!existing) {
      return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Consent record not found.' } });
    }
    existing.granted = false;
    existing.updatedAt = now;
    existing.withdrawnAt = now;
    await existing.save();
    await recordAccessLog({
      actor: request.user,
      patientId: request.user.patientId || null,
      action: 'consent_withdrawn',
      targetId: existing.id,
      detail: purpose,
    });
    return response.json({ consent: existing.toObject() });
  } catch (error) { return next(error); }
});

privacyRouter.get('/privacy/access-logs', async (request, response, next) => {
  try {
    const rawLimit = Number(request.query.limit || 25);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 100) : 25;
    let query;
    if (request.user.role === 'supervisor') {
      query = {};
    } else if (request.user.patientId) {
      query = { patientId: request.user.patientId };
    } else {
      query = { actorId: request.user.id };
    }
    const logs = await AccessLog.find(query).sort({ createdAt: -1 }).limit(limit).lean();
    return response.json({ logs });
  } catch (error) { return next(error); }
});

privacyRouter.delete('/privacy/account', async (request, response, next) => {
  try {
    const confirm = String(request.body?.confirm || '').trim();
    const password = String(request.body?.password || '');
    if (confirm !== 'DELETE') {
      return response.status(400).json({ error: { code: 'CONFIRM_REQUIRED', message: 'Type DELETE to confirm account deletion.' } });
    }
    if (!password) {
      return response.status(400).json({ error: { code: 'PASSWORD_REQUIRED', message: 'Enter your password to confirm deletion.' } });
    }
    const user = await User.findOne({ id: request.user.id }).lean();
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return response.status(401).json({ error: { code: 'INVALID_PASSWORD', message: 'Password is incorrect.' } });
    }
    const patientId = user.patientId || null;
    if (patientId) {
      await Promise.all([
        Prescription.deleteMany({ patientId }),
        Change.deleteMany({ patientId }),
        Conflict.deleteMany({ patientId }),
        Appointment.deleteMany({ patientId }),
        Share.deleteMany({ patientId }),
        FamilyAccess.deleteMany({ patientId }),
        ConsentRecord.deleteMany({ patientId }),
        Patient.deleteOne({ id: patientId }),
      ]);
    }
    await Promise.all([
      ConsentRecord.deleteMany({ userId: user.id }),
      FamilyAccess.deleteMany({ userId: user.id }),
      Notification.deleteMany({ userId: user.id }),
      User.deleteOne({ id: user.id }),
    ]);
    await recordAccessLog({
      actor: { id: null, role: user.role },
      patientId: null,
      action: 'account_deleted',
      targetId: null,
      detail: 'Account and linked patient records deleted.',
    });
    return response.json({ deleted: true });
  } catch (error) { return next(error); }
});
