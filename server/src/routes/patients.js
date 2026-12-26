/** @file server/src/routes/patients.js - Creates and lists role-scoped patient records. @owner A @author A (written with ChatGPT during the foundation task) @explain Workers see patients they registered, patients see only their linked record, and supervisors can list all records. New records must pass the shared patient schema. @dependsOn Patient model, auth and role middleware, patient JSON Schema @usedBy server/src/app.js @contract shared/schemas/patient.schema.json @status real @nextOwner B */
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { Change } from '../models/Change.js';
import { Appointment } from '../models/Appointment.js';
import { Share } from '../models/Share.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';
import { validateBody } from '../middleware/validate.js';
import patientSchema from '../../../shared/schemas/patient.schema.json' with { type: 'json' };

export const patientsRouter = Router();
patientsRouter.use(authenticate);

patientsRouter.get('/patients', async (request, response, next) => {
  try {
    let query = {};
    if (request.user.role === 'worker') query = { createdBy: request.user.id };
    if (request.user.role === 'patient') query = { id: request.user.patientId };
    if (request.user.role === 'doctor') {
      const [appointments, shares] = await Promise.all([
        Appointment.find({ doctorId: request.user.id }).distinct('patientId'),
        Share.find({ doctorId: request.user.id }).distinct('patientId'),
      ]);
      query = { id: { $in: [...new Set([...appointments, ...shares])] } };
    }
    response.json({ patients: await Patient.find(query).sort({ createdAt: -1 }).lean() });
  } catch (error) { next(error); }
});

patientsRouter.post('/patients', requireRole('worker', 'supervisor'), (request, response, next) => {
  request.body.id ||= randomUUID();
  request.body.createdBy = request.user.id;
  request.body.createdAt ||= new Date().toISOString();
  request.body.updatedAt ||= request.body.createdAt;
  request.body.version ||= 1;
  next();
}, validateBody(patientSchema), async (request, response, next) => {
  try {
    const patient = await Patient.create(request.body);
    response.status(201).json({ patient: patient.toObject() });
  } catch (error) { next(error); }
});

patientsRouter.get('/patients/:id', async (request, response, next) => {
  try {
    const patient = await Patient.findOne({ id: request.params.id }).lean();
    const allowed = patient && (request.user.role === 'supervisor'
      || (request.user.role === 'worker' && patient.createdBy === request.user.id)
      || (request.user.role === 'patient' && patient.id === request.user.patientId));
    if (!allowed) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient not found.' } });
    return response.json({ patient });
  } catch (error) { return next(error); }
});

patientsRouter.get('/patients/:id/timeline', async (request, response, next) => {
  try {
    const patient = await Patient.findOne({ id: request.params.id }).lean();
    if (!patient) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient not found.' } });
    const doctorAccess = request.user.role === 'doctor' && (await Appointment.exists({ patientId: patient.id, doctorId: request.user.id }) || await Share.exists({ patientId: patient.id, doctorId: request.user.id }));
    const allowed = request.user.role === 'supervisor' || doctorAccess || (request.user.role === 'worker' && patient.createdBy === request.user.id) || (request.user.role === 'patient' && patient.id === request.user.patientId);
    if (!allowed) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient not found.' } });
    const [prescriptions, changes] = await Promise.all([Prescription.find({ patientId: patient.id }).sort({ createdAt: -1 }).lean(), Change.find({ patientId: patient.id }).sort({ cursor: -1 }).lean()]);
    return response.json({ patient, prescriptions, changes });
  } catch (error) { return next(error); }
});
