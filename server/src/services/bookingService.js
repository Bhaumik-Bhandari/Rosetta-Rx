/** @file server/src/services/bookingService.js - Creates unique requested appointments. @owner A @author A (written with ChatGPT during the foundation task) @explain The database unique index is the final protection against two requests taking the same doctor start time. Duplicate-key errors become a clear conflict response at the route. @dependsOn Appointment model, notification service @usedBy appointment route @contract shared/schemas/appointment.schema.json @status real @nextOwner B */
import { randomUUID } from 'node:crypto';
import { Appointment } from '../models/Appointment.js';
import { createNotification } from './notificationService.js';

export async function bookAppointment(input, user) {
  const alreadyBooked = await Appointment.exists({ doctorId: input.doctorId, slotStart: input.slotStart, status: { $ne: 'cancelled' } });
  if (alreadyBooked) throw Object.assign(new Error('That doctor slot is already booked.'), { code: 'SLOT_TAKEN', status: 409 });
  const appointment = await Appointment.create({ ...input, id: input.id || randomUUID(), createdBy: user.id, status: 'requested', version: 1 });
  await createNotification({ userId: appointment.doctorId, type: 'appointment', title: 'New appointment request', body: 'A demo patient requested an appointment.', link: `/appointments/${appointment.id}` });
  return appointment;
}
