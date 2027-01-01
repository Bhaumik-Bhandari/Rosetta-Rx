import { DeletedPatient } from '../models/DeletedPatient.js';
import { accessiblePatient, notFound } from '../services/patientAccess.js';
import { deletePatientData } from '../services/deletePatient.js';
import { mayManagePatient } from '../services/patientAccess.js';
/** @file server/src/routes/patients.js - Creates and lists role-scoped patient records. @owner A @author A (written with ChatGPT during the foundation task) @explain Workers see patients they registered, patients see only their linked record, and supervisors can list all records. New records must pass the shared patient schema. @dependsOn Patient model, auth and role middleware, patient JSON Schema @usedBy server/src/app.js @contract shared/schemas/patient.schema.json @status real @nextOwner B */
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { Change } from '../models/Change.js';
import { Appointment } from '../models/Appointment.js';
import { Share } from '../models/Share.js';
import { authenticate } from '../middleware/auth.js';
import { canAccessPatient } from '../middleware/patientAccess.js';
import { requireRole } from '../middleware/roles.js';
import { validateBody } from '../middleware/validate.js';
import { recordAccessLog } from '../services/accessLog.js';
import patientSchema from '../../../shared/schemas/patient.schema.json' with { type: 'json' };

export const patientsRouter = Router();
patientsRouter.use(authenticate);

patientsRouter.get('/deleted-patients', async (request, response, next) => {
  try {
    const query = request.user.role === 'supervisor' ? {} :
      request.user.role === 'worker' ? { createdBy: request.user.id } :
      request.user.role === 'patient' ? { id: request.user.patientId || '__none__' } : { id: '__none__' };
    return response.json({ ids: await DeletedPatient.distinct('id', query) });
  } catch (error) { return next(error); }
});

patientsRouter.get('/patients', async (request, response, next) => {
  try {
    let query = {};
    if (request.user.role === 'worker') query = { createdBy: request.user.id };
    if (request.user.role === 'patient') query = { id: request.user.patientId };
    if (request.user.role === 'doctor') {
      const [appointments, shares] = await Promise.all([
        Appointment.find({ doctorId: request.user.id, samePhone: { $ne: true } }).distinct('patientId'),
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
    if (await DeletedPatient.exists({ id: request.body.id })) return response.status(409).json({ error: { code: 'DELETED', message: 'This patient was deleted.' } });
    const patient = await Patient.create(request.body);
    response.status(201).json({ patient: patient.toObject() });
  } catch (error) { next(error); }
});

patientsRouter.get('/patients/:id', async (request, response, next) => {
  try {
    const patient = await Patient.findOne({ id: request.params.id }).lean();
    if (!await canAccessPatient(request.user, patient)) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient not found.' } });
    await recordAccessLog({ actor: request.user, patientId: patient.id, action: 'view_patient', targetId: patient.id });
    return response.json({ patient });
  } catch (error) { return next(error); }
});

patientsRouter.get('/patients/:id/timeline', async (request, response, next) => {
  try {
    const patient = await Patient.findOne({ id: request.params.id }).lean();
    if (!await canAccessPatient(request.user, patient)) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient not found.' } });
    const [prescriptions, changes] = await Promise.all([Prescription.find({ patientId: patient.id }).sort({ createdAt: -1 }).lean(), Change.find({ patientId: patient.id, ...(request.user.role === 'doctor' ? { entity: { $ne: 'note' } } : {}) }).sort({ cursor: -1 }).lean()]);
    await recordAccessLog({ actor: request.user, patientId: patient.id, action: 'view_timeline', targetId: patient.id });
    return response.json({ patient, prescriptions, changes });
  } catch (error) { return next(error); }
});

const editable = ['name','dob','village','phone','caregiverName','allergies','conditions'];
const updateSchema = { type: 'object', additionalProperties: false,
  properties: Object.fromEntries(editable.map((key) => [key, patientSchema.properties[key]])) };

patientsRouter.put('/patients/:id', validateBody(updateSchema), async (request, response, next) => {
  try {
    const patient = await accessiblePatient(request.user, request.params.id);
    if (!mayManagePatient(request.user, patient)) return notFound(response);
    for (const [key, value] of Object.entries(request.body)) {
      patient.set(key, value);
      patient.fieldVersions = { ...patient.fieldVersions, [key]: Number(patient.fieldVersions?.[key] || 0) + 1 };
    }
    patient.version++;
    await patient.save();
    return response.json({ patient: patient.toObject() });
  } catch (error) { return next(error); }
});

patientsRouter.delete('/patients/:id', async (request, response, next) => {
  try {
    const patient = await accessiblePatient(request.user, request.params.id);
    if (!mayManagePatient(request.user, patient)) return notFound(response);
    await deletePatientData(patient.id, patient.createdBy);
    return response.status(204).end();
  } catch (error) { return next(error); }
});
