/** @file server/src/routes/family.js - Manages patient-controlled caregiver invites and withdrawals. @owner A @author A (written with AI assistance) @explain Patients can invite an existing account by email to view a daily summary and can withdraw access immediately. Only the owning patient can manage their grants. @dependsOn FamilyAccess, User, Patient models and auth middleware @usedBy server/src/app.js @contract Agent Guide F12 @status real */
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { FamilyAccess } from '../models/FamilyAccess.js';
import { User } from '../models/User.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';

export const familyRouter = Router();
familyRouter.use(authenticate);

familyRouter.get('/family', requireRole('patient'), async (request, response, next) => {
  try {
    const grants = await FamilyAccess.find({ patientId: request.user.patientId }).sort({ grantedAt: -1 }).lean();
    return response.json({ grants });
  } catch (error) { return next(error); }
});

familyRouter.post('/family', requireRole('patient'), async (request, response, next) => {
  try {
    const email = String(request.body?.email || '').trim().toLowerCase();
    if (!email) {
      return response.status(400).json({ error: { code: 'INVALID_EMAIL', message: 'Enter an account email to invite.' } });
    }
    const targetUser = await User.findOne({ email }).lean();
    if (!targetUser) {
      return response.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'No demo account matches that email.' } });
    }
    if (targetUser.id === request.user.id) {
      return response.status(400).json({ error: { code: 'INVALID_TARGET', message: 'You cannot invite your own account.' } });
    }
    const existing = await FamilyAccess.findOne({ patientId: request.user.patientId, userId: targetUser.id });
    if (existing && !existing.withdrawnAt) {
      return response.status(200).json({ grant: existing.toObject() });
    }
    const grant = await FamilyAccess.create({
      id: randomUUID(),
      patientId: request.user.patientId,
      userId: targetUser.id,
      invitedEmail: targetUser.email,
      grantedAt: new Date().toISOString(),
      withdrawnAt: null,
    });
    return response.status(201).json({ grant: grant.toObject() });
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
    return response.json({ grant: grant.toObject() });
  } catch (error) { return next(error); }
});
