/** @file server/src/routes/appointments.js - Lists doctors, slots, and role-scoped appointment requests. @owner A @author A (written with ChatGPT during the foundation task) @explain Patients can request a demo slot, doctors can see and update their requests, and the unique index rejects double booking. Appointment requests create an in-app notice for the doctor. @dependsOn Appointment, Slot, User, Patient models and booking service @usedBy server/src/app.js @contract shared/schemas/appointment.schema.json @status real @nextOwner B */
import { Router } from 'express';
import { Appointment } from '../models/Appointment.js';
import { Slot } from '../models/Slot.js';
import { User } from '../models/User.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';
import { bookAppointment } from '../services/bookingService.js';

export const appointmentsRouter = Router();
appointmentsRouter.use(authenticate);

appointmentsRouter.get('/doctors', async (_request, response, next) => {
  try { response.json({ doctors: await User.find({ role: 'doctor' }).select('id name').lean() }); }
  catch (error) { next(error); }
});

appointmentsRouter.get('/doctors/:id/slots', async (request, response, next) => {
  try {
    const date = String(request.query.date || '');
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return response.status(400).json({ error: { code: 'INVALID_DATE', message: 'Date must use YYYY-MM-DD format.' } });
    }
    const filter = date
      ? { doctorId: request.params.id, start: new RegExp(`^${date}`) }
      : { doctorId: request.params.id };
    const slots = await Slot.find(filter).sort({ start: 1 }).lean();
    const booked = new Set((await Appointment.find({ doctorId: request.params.id, status: { $ne: 'cancelled' } }).select('slotStart').lean()).map((item) => item.slotStart));
    return response.json({ slots: slots.filter((slot) => !booked.has(slot.start)) });
  } catch (error) { return next(error); }
});

appointmentsRouter.post('/appointments', requireRole('patient'), async (request, response, next) => {
  try {
    const data = request.body || {};
    if (!data.doctorId || !data.slotStart || !data.slotEnd || !['video', 'inperson'].includes(data.mode)) {
      return response.status(400).json({ error: { code: 'INVALID_APPOINTMENT', message: 'Doctor, slot, and mode are required.' } });
    }
    const appointment = await bookAppointment({ ...data, samePhone: false, patientId: request.user.patientId }, request.user);
    return response.status(201).json({ appointment: appointment.toObject() });
  } catch (error) {
    if (error.code === 11000 || error.code === 'SLOT_TAKEN') return response.status(409).json({ error: { code: 'SLOT_TAKEN', message: 'That doctor slot is already booked.' } });
    return next(error);
  }
});

appointmentsRouter.get('/appointments', requireRole('doctor', 'patient', 'supervisor'), async (request, response, next) => {
  try {
    const query = request.user.role === 'doctor' ? { doctorId: request.user.id, samePhone: { $ne: true } }
      : request.user.role === 'patient' ? { patientId: request.user.patientId } : {};
    response.json({ appointments: await Appointment.find(query).sort({ slotStart: 1 }).lean() });
  } catch (error) { next(error); }
});

appointmentsRouter.patch('/appointments/:id', requireRole('doctor'), async (request, response, next) => {
  try {
    const appointment = await Appointment.findOne({ id: request.params.id, doctorId: request.user.id, samePhone: { $ne: true } });
    if (!appointment) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Appointment not found.' } });
    if (['confirmed', 'completed', 'cancelled'].includes(request.body?.status)) appointment.status = request.body.status;
    appointment.version += 1;
    await appointment.save();
    return response.json({ appointment: appointment.toObject() });
  } catch (error) { return next(error); }
});

appointmentsRouter.post('/appointments/:id/notes', requireRole('doctor'), async (request, response, next) => {
  try {
    const appointment = await Appointment.findOne({ id: request.params.id, doctorId: request.user.id, samePhone: { $ne: true } });
    if (!appointment) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Appointment not found.' } });
    appointment.doctorNotes = String(request.body?.note || '').slice(0, 4000);
    appointment.version += 1;
    await appointment.save();
    return response.json({ appointment: appointment.toObject() });
  } catch (error) { return next(error); }
});
