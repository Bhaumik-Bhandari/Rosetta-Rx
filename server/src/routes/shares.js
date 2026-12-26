/** @file server/src/routes/shares.js - Creates and removes patient-authorized doctor shares. @owner A @author A (written with ChatGPT during the foundation task) @explain A patient can grant a doctor case access and later revoke it. Share records are unique per patient and doctor. @dependsOn Share, Patient, User models and auth middleware @usedBy server/src/app.js @contract shares API in docs/CONTRACTS.md @status real @nextOwner B */
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { Share } from '../models/Share.js';
import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';

export const sharesRouter = Router();
sharesRouter.post('/shares', authenticate, requireRole('patient'), async (request, response, next) => {
  try {
    const doctor = await User.findOne({ id: request.body?.doctorId, role: 'doctor' });
    const patient = await Patient.findOne({ id: request.user.patientId });
    if (!doctor || !patient) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Doctor or patient not found.' } });
    const share = await Share.findOneAndUpdate({ patientId: patient.id, doctorId: doctor.id }, { $setOnInsert: { id: randomUUID(), createdBy: request.user.id, createdAt: new Date().toISOString() } }, { upsert: true, new: true });
    return response.status(201).json({ share });
  } catch (error) { return next(error); }
});
sharesRouter.delete('/shares', authenticate, requireRole('patient'), async (request, response, next) => {
  try {
    await Share.deleteOne({ patientId: request.user.patientId, doctorId: request.body?.doctorId });
    return response.status(204).end();
  } catch (error) { return next(error); }
});
