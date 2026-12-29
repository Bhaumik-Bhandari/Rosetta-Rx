/** @file server/src/routes/audit.js - Verifies patient history hash chains. @owner A @author A (written with ChatGPT during the foundation task) @explain Verification recomputes each stored entry from the genesis hash and reports the first broken position. It returns a boolean result without exposing private prescription text. @dependsOn Change model, hashChain service @usedBy server/src/app.js @contract shared/schemas/change.schema.json @status real @nextOwner B */
import { Router } from 'express';
import { Change } from '../models/Change.js';
import { Patient } from '../models/Patient.js';
import { Appointment } from '../models/Appointment.js';
import { Share } from '../models/Share.js';
import { GENESIS_HASH, hashChange } from '../services/hashChain.js';
import { authenticate } from '../middleware/auth.js';

export const auditRouter = Router();
auditRouter.use(authenticate);

auditRouter.get('/audit/verify/:patientId', async (request, response, next) => {
  try {
    const patient = await Patient.findOne({ id: request.params.patientId }).lean();
    const user = request.user;
    const doctorAccess = patient && user.role === 'doctor' && (await Appointment.exists({ patientId: patient.id, doctorId: user.id }) || await Share.exists({ patientId: patient.id, doctorId: user.id }));
    const allowed = patient && (user.role === 'supervisor' || doctorAccess
      || (user.role === 'worker' && patient.createdBy === user.id)
      || (user.role === 'patient' && patient.id === user.patientId));
    if (!allowed) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient not found.' } });
    const changes = await Change.find({ patientId: request.params.patientId }).sort({ cursor: 1 }).lean();
    let previous = GENESIS_HASH;
    for (const [index, change] of changes.entries()) {
      const expected = hashChange(change, previous);
      if (change.prevHash !== previous || change.hash !== expected) {
        return response.json({ valid: false, checked: index, brokenAt: change.id });
      }
      previous = change.hash;
    }
    return response.json({ valid: true, checked: changes.length });
  } catch (error) { return next(error); }
});
