/** @file server/src/routes/family.js - Manages patient-controlled caregiver invites and withdrawals. @owner A @author A (written with AI assistance) @explain Patients can invite an existing account by email to view a daily summary and can withdraw access immediately. Only the owning patient can manage their grants. @dependsOn FamilyAccess, User, Patient models and auth middleware @usedBy server/src/app.js @contract Agent Guide F12 @status real */
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { FamilyAccess } from '../models/FamilyAccess.js';
import { User } from '../models/User.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';
import { recordAccessLog } from '../services/accessLog.js';

export const familyRouter = Router();
familyRouter.use(authenticate);

function formatGrant(grant) {
  const nowMs = Date.now();
  const expiresMs = grant.expiresAt ? Date.parse(grant.expiresAt) : NaN;
  return {
    ...grant,
    expiresAt: grant.expiresAt ?? null,
    withdrawnAt: grant.withdrawnAt ?? null,
    isExpired: Number.isFinite(expiresMs) && expiresMs <= nowMs,
  };
}

familyRouter.get('/family', requireRole('patient'), async (request, response, next) => {
  try {
    const grants = await FamilyAccess.find({ patientId: request.user.patientId }).sort({ grantedAt: -1 }).lean();
    return response.json({ grants: grants.map(formatGrant) });
  } catch (error) { return next(error); }
});

familyRouter.post('/family', requireRole('patient'), async (request, response, next) => {
  try {
    const email = String(request.body?.email || '').trim().toLowerCase();
    if (!email) {
      return response.status(400).json({ error: { code: 'INVALID_EMAIL', message: 'Enter an account email to invite.' } });
    }
    const rawDays = request.body?.expiresInDays == null ? 7 : Number(request.body.expiresInDays);
    if (!Number.isInteger(rawDays) || rawDays < 1 || rawDays > 90) {
      return response.status(400).json({ error: { code: 'INVALID_EXPIRY', message: 'Expiry must be between 1 and 90 days.' } });
    }
    const targetUser = await User.findOne({ email }).lean();
    if (!targetUser) {
      return response.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'No demo account matches that email.' } });
    }
    if (targetUser.id === request.user.id) {
      return response.status(400).json({ error: { code: 'INVALID_TARGET', message: 'You cannot invite your own account.' } });
    }
    const existing = await FamilyAccess.findOne({ patientId: request.user.patientId, userId: targetUser.id });
    if (existing && !existing.withdrawnAt && (!existing.expiresAt || Date.parse(existing.expiresAt) > Date.now())) {
      return response.status(200).json({ grant: formatGrant(existing.toObject()) });
    }
    const grantedAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + rawDays * 24 * 60 * 60 * 1000).toISOString();
    const grant = await FamilyAccess.create({
      id: randomUUID(),
      patientId: request.user.patientId,
      userId: targetUser.id,
      invitedEmail: targetUser.email,
      grantedAt,
      expiresAt,
      withdrawnAt: null,
    });
    await recordAccessLog({
      actor: request.user,
      patientId: request.user.patientId,
      action: 'family_invite',
      targetId: grant.id,
      detail: `${rawDays}d expiry`,
    });
    return response.status(201).json({ grant: formatGrant(grant.toObject()) });
  } catch (error) { return next(error); }
});

familyRouter.delete('/family/:id', requireRole('patient'), async (request, response, next) => {
  try {
    const grant = await FamilyAccess.findOne({ id: request.params.id, patientId: request.user.patientId });
    if (!grant) {
      return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Family access grant not found.' } });
    }
    grant.withdrawnAt = new Date().toISOString();
    await grant.save();
    await recordAccessLog({
      actor: request.user,
      patientId: request.user.patientId,
      action: 'family_revoke',
      targetId: grant.id,
      detail: 'Caregiver access withdrawn',
    });
    return response.json({ grant: formatGrant(grant.toObject()) });
  } catch (error) { return next(error); }
});
