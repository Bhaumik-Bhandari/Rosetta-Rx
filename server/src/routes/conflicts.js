/** @file server/src/routes/conflicts.js - Lists and resolves same-field sync conflicts. @owner A @author A (written with ChatGPT during the foundation task) @explain Only supervisors or users who can access the patient can list a conflict. Resolution applies the selected value to the patient and records who made the choice. @dependsOn Conflict and Patient models, auth and role middleware @usedBy server/src/app.js @contract shared/schemas/conflict.schema.json @status real @nextOwner B */
import { Router } from 'express';
import { Conflict } from '../models/Conflict.js';
import { Patient } from '../models/Patient.js';
import { Appointment } from '../models/Appointment.js';
import { Share } from '../models/Share.js';
import { authenticate } from '../middleware/auth.js';

export const conflictsRouter = Router();
conflictsRouter.use(authenticate);

conflictsRouter.get('/conflicts', async (request, response, next) => {
  try {
    let query = {};
    if (request.user.role !== 'supervisor') {
      let patientIds = [];
      if (request.user.role === 'worker') patientIds = await Patient.find({ createdBy: request.user.id }).distinct('id');
      if (request.user.role === 'patient') patientIds = [request.user.patientId];
      if (request.user.role === 'doctor') {
        const [appointments, shares] = await Promise.all([
          Appointment.find({ doctorId: request.user.id, samePhone: { $ne: true } }).distinct('patientId'),
          Share.find({ doctorId: request.user.id }).distinct('patientId'),
        ]);
        patientIds = [...new Set([...appointments, ...shares])];
      }
      query = { patientId: { $in: patientIds } };
    }
    response.json({ conflicts: await Conflict.find(query).lean() });
  } catch (error) { next(error); }
});

conflictsRouter.post('/conflicts/:id/resolve', async (request, response, next) => {
  try {
    const conflict = await Conflict.findOne({ id: request.params.id, status: 'open' });
    if (!conflict) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Open conflict not found.' } });
    const patient = await Patient.findOne({ id: conflict.recordId });
    if (!patient) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient not found.' } });
    const doctorAccess = request.user.role === 'doctor' && (await Appointment.exists({ patientId: patient.id, doctorId: request.user.id, samePhone: { $ne: true } }) || await Share.exists({ patientId: patient.id, doctorId: request.user.id }));
    const allowed = request.user.role === 'supervisor' || doctorAccess
      || (request.user.role === 'worker' && patient.createdBy === request.user.id)
      || (request.user.role === 'patient' && patient.id === request.user.patientId);
    if (!allowed) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Open conflict not found.' } });
    const choice = request.body?.candidateIndex;
    if (!Number.isInteger(choice) || !conflict.candidates[choice]) {
      return response.status(400).json({ error: { code: 'INVALID_CHOICE', message: 'Choose one listed candidate.' } });
    }
    patient.set(conflict.field, conflict.candidates[choice].value);
    patient.version += 1;
    patient.fieldVersions = { ...(patient.fieldVersions || {}), [conflict.field]: Number(patient.fieldVersions?.[conflict.field] || 0) + 1 };
    await patient.save();
    conflict.status = 'resolved';
    conflict.resolvedValue = conflict.candidates[choice].value;
    conflict.resolvedBy = request.user.id;
    conflict.resolvedAt = new Date().toISOString();
    await conflict.save();
    return response.json({ conflict: conflict.toObject() });
  } catch (error) { return next(error); }
});
