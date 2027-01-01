/** @file server/src/routes/prescriptions.js - Creates and retrieves scoped prescription records. @owner A @author A (written with ChatGPT during the foundation task) @explain A prescription can be created only by a signed-in worker, patient, or doctor. Its body is checked against the shared schema and patient access is checked before returning it. @dependsOn Prescription and Patient models, auth middleware, shared schemas @usedBy server/src/app.js @contract shared/schemas/prescription.schema.json @status real @nextOwner B */
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { Prescription } from '../models/Prescription.js';
import { UploadedImage } from '../models/UploadedImage.js';
import { Patient } from '../models/Patient.js';
import { Appointment } from '../models/Appointment.js';
import { Share } from '../models/Share.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';
import { validateBody } from '../middleware/validate.js';
import prescriptionSchema from '../../../shared/schemas/prescription.schema.json' with { type: 'json' };

export const prescriptionsRouter = Router();
prescriptionsRouter.use(authenticate);

prescriptionsRouter.post('/prescriptions', requireRole('worker', 'doctor', 'patient'), (request, response, next) => {
  request.body.id ||= randomUUID();
  request.body.createdBy = request.user.id;
  request.body.createdAt ||= new Date().toISOString();
  request.body.version ||= 1;
  next();
}, validateBody(prescriptionSchema), async (request, response, next) => {
  try {
    const patient = await Patient.findOne({ id: request.body.patientId });
    const doctorAccess = request.user.role === 'doctor' && (await Appointment.exists({ patientId: request.body.patientId, doctorId: request.user.id, samePhone: { $ne: true } }) || await Share.exists({ patientId: request.body.patientId, doctorId: request.user.id }));
    const permitted = patient && (request.user.role === 'supervisor'
      || (request.user.role === 'worker' && patient.createdBy === request.user.id)
      || (request.user.role === 'patient' && patient.id === request.user.patientId)
      || doctorAccess);
    if (!permitted) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient not found.' } });
    if (request.body.imageRef && !(await UploadedImage.exists({ filename: request.body.imageRef, patientId: patient.id }))) return response.status(400).json({ error: { code: 'INVALID_IMAGE', message: 'Image is not linked to this patient.' } });
    const prescription = await Prescription.create(request.body);
    return response.status(201).json({ prescription: prescription.toObject() });
  } catch (error) { return next(error); }
});

prescriptionsRouter.get('/prescriptions/:id', async (request, response, next) => {
  try {
    const prescription = await Prescription.findOne({ id: request.params.id }).lean();
    if (!prescription) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Prescription not found.' } });
    const patient = await Patient.findOne({ id: prescription.patientId }).lean();
    const doctorAccess = request.user.role === 'doctor' && (await Appointment.exists({ patientId: prescription.patientId, doctorId: request.user.id, samePhone: { $ne: true } }) || await Share.exists({ patientId: prescription.patientId, doctorId: request.user.id }));
    const permitted = request.user.role === 'supervisor' || doctorAccess
      || (request.user.role === 'worker' && patient?.createdBy === request.user.id)
      || (request.user.role === 'patient' && patient?.id === request.user.patientId);
    if (!permitted) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Prescription not found.' } });
    return response.json({ prescription });
  } catch (error) { return next(error); }
});

import { readFileSync } from 'node:fs';
import { buildSafetyReport } from '../../../client/src/engine/index.js';
import { mayManagePatient } from '../services/patientAccess.js';

const readKb = (name) => JSON.parse(readFileSync(new globalThis.URL('../../../client/public/data/' + name + '.json', import.meta.url), 'utf8'));
const kb = { drugs: readKb('drugs'), interactions: readKb('interactions') };

prescriptionsRouter.patch('/prescriptions/:id/status', async (req, res, next) => {
  try {
    const { itemId, status, baseVersion } = req.body || {};
    if (typeof itemId !== 'string' || !['active','stopped','unsure'].includes(status) || !Number.isInteger(baseVersion))
      return res.status(400).json({ error: { code: 'INVALID_STATUS', message: 'Invalid medicine status.' } });
    const record = await Prescription.findOne({ id: req.params.id });
    const patient = record && await Patient.findOne({ id: record.patientId });
    if (!mayManagePatient(req.user, patient)) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Prescription not found.' } });
    const item = record.items.find((line) => line.id === itemId);
    if (!item) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Medicine not found.' } });
    if (item.status === status) return res.json({ prescription: record.toObject() });
    if (record.version !== baseVersion) return res.status(409).json({ error: { code: 'VERSION_CONFLICT', message: 'Medicine record changed. Review before retrying.' } });
    const items = record.items.map((line) => line.id === itemId ? { ...line, status } : line);
    const safety = buildSafetyReport([{ items }], patient.toObject(), kb);
    const updated = await Prescription.findOneAndUpdate({ id: record.id, version: baseVersion },
      { $set: { items, safety }, $inc: { version: 1 } }, { new: true });
    if (!updated) return res.status(409).json({ error: { code: 'VERSION_CONFLICT', message: 'Medicine record changed. Review before retrying.' } });
    return res.json({ prescription: updated.toObject() });
  } catch (error) { return next(error); }
});
