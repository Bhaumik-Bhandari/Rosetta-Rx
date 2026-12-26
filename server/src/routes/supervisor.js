/** @file server/src/routes/supervisor.js - Provides basic supervisor counts and sync activity. @owner A @author A (written with ChatGPT during the foundation task) @explain The dashboard aggregates demo record counts and the latest device change timestamp. It exposes counts only to supervisor accounts. @dependsOn Patient, Prescription, Conflict, Change models and role middleware @usedBy server/src/app.js @contract supervisor API in docs/CONTRACTS.md @status real @nextOwner B */
import { Router } from 'express';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { Conflict } from '../models/Conflict.js';
import { Change } from '../models/Change.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';

export const supervisorRouter = Router();
supervisorRouter.get('/supervisor/dashboard', authenticate, requireRole('supervisor'), async (_request, response, next) => {
  try {
    const [patients, prescriptions, openConflicts, latestChange] = await Promise.all([
      Patient.countDocuments(), Prescription.countDocuments(), Conflict.countDocuments({ status: 'open' }), Change.findOne().sort({ cursor: -1 }).select('ts deviceId').lean(),
    ]);
    return response.json({ patients, urgentPrescriptions: await Prescription.countDocuments({ 'safety.overallSeverity': 'severe' }), openConflicts, lastSync: latestChange ? { time: latestChange.ts, deviceId: latestChange.deviceId } : null });
  } catch (error) { return next(error); }
});
