import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { authenticate } from '../middleware/auth.js';
import { accessiblePatient, accessiblePatientIds, mayManagePatient, notFound } from '../services/patientAccess.js';
import { Appointment } from '../models/Appointment.js';
import { Slot } from '../models/Slot.js';
import { User } from '../models/User.js';
import { VisitNote } from '../models/VisitNote.js';

export const visitsRouter = Router();
visitsRouter.use(authenticate);

visitsRouter.get('/slots', async (_req, res, next) => {
  try {
    const slots = await Slot.find({ start: { $gt: new Date().toISOString() } }).sort({ start: 1 }).limit(500).lean();
    const doctors = await User.find({ role: 'doctor', id: { $in: slots.map((s) => s.doctorId) } }).select('id name').lean();
    const names = new Map(doctors.map((doctor) => [doctor.id, doctor.name]));
    const booked = new Set((await Appointment.find({}).select('doctorId slotStart').lean()).map((a) => a.doctorId + '|' + a.slotStart));
    return res.json({ slots: slots.filter((s) => names.has(s.doctorId) && !booked.has(s.doctorId + '|' + s.start))
      .map((s) => ({ doctorId: s.doctorId, doctorName: names.get(s.doctorId), start: s.start, end: s.end, mode: s.mode })) });
  } catch (error) { return next(error); }
});

// The slot field distinguishes the same-phone booking flow from legacy requests.
visitsRouter.post('/appointments', async (req, res, next) => {
  if (!Object.hasOwn(req.body || {}, 'slot')) return next('route');
  try {
    const { patientId, doctorId, slot } = req.body;
    const patient = await accessiblePatient(req.user, patientId);
    if (!mayManagePatient(req.user, patient)) return notFound(res);
    if (typeof doctorId !== 'string' || typeof slot !== 'string' || !Number.isFinite(Date.parse(slot)) ||
        Date.parse(slot) <= Date.now()) return res.status(400).json({ error: { message: 'Choose an available future slot.' } });
    const [available, doctor] = await Promise.all([
      Slot.findOne({ doctorId, start: slot }), User.findOne({ id: doctorId, role: 'doctor' }).select('id name')
    ]);
    if (!available || !doctor) return res.status(400).json({ error: { message: 'Choose an available demo doctor and slot.' } });
    if (await Appointment.exists({ doctorId, slotStart: slot }))
      return res.status(409).json({ error: { message: 'That doctor slot is already booked.' } });
    const appointment = await Appointment.create({ id: randomUUID(), patientId, doctorId, doctorName: doctor.name, samePhone: true,
      slotStart: available.start, slotEnd: available.end, mode: 'inperson', status: 'confirmed', createdBy: req.user.id });
    return res.status(201).json({ appointment });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: { message: 'That doctor slot is already booked.' } });
    return next(error);
  }
});

visitsRouter.get('/visit-appointments', async (req, res, next) => {
  try {
    const patient = await accessiblePatient(req.user, req.query.patientId);
    if (!mayManagePatient(req.user, patient)) return notFound(res);
    return res.json({ appointments: await Appointment.find({ patientId: patient.id }).sort({ slotStart: 1 }).lean() });
  } catch (error) { return next(error); }
});

visitsRouter.put('/appointments/:id', async (req, res, next) => {
  try {
    const appointment = await Appointment.findOne({ id: req.params.id });
    const patient = appointment && await accessiblePatient(req.user, appointment.patientId);
    if (!mayManagePatient(req.user, patient)) return notFound(res);
    if (!['cancelled', 'completed'].includes(req.body?.status))
      return res.status(400).json({ error: { message: 'Only cancellation or completion is supported.' } });
    if (appointment.status === 'cancelled' || appointment.status === 'completed')
      return res.status(409).json({ error: { message: 'This booking is already closed.' } });
    appointment.status = req.body.status;
    appointment.version++;
    await appointment.save();
    return res.json({ appointment });
  } catch (error) { return next(error); }
});

visitsRouter.get('/visit-notes', async (req, res, next) => {
  try {
    const patient = await accessiblePatient(req.user, req.query.patientId);
    if (!mayManagePatient(req.user, patient)) return notFound(res);
    const notes = await VisitNote.find({ patientId: patient.id }).sort({ confirmedAt: -1 }).lean();
    return res.json({ notes, patientIds: await accessiblePatientIds(req.user) });
  } catch (error) { return next(error); }
});
