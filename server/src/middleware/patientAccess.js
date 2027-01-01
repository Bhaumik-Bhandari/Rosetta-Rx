/** @file server/src/middleware/patientAccess.js - Shared role- and ownership-based patient access checks. @owner A @author A (written with AI assistance) @explain Centralizes patient scoping so patients, sync, conflicts, and audit verification refuse access to another user's patient ID consistently. @dependsOn Patient, Appointment, Share models @usedBy audit.js, sync.js @contract docs/CONTRACTS.md @status real @nextOwner B */
import { Patient } from '../models/Patient.js';
import { Appointment } from '../models/Appointment.js';
import { Share } from '../models/Share.js';

export async function canAccessPatient(user, patient) {
  if (!user || !patient) return false;
  if (user.role === 'supervisor') return true;
  if (user.role === 'worker') return patient.createdBy === user.id;
  if (user.role === 'patient') return patient.id === user.patientId;
  if (user.role === 'doctor') {
    const [hasAppointment, hasShare] = await Promise.all([
      Appointment.exists({ patientId: patient.id, doctorId: user.id, samePhone: { $ne: true } }),
      Share.exists({ patientId: patient.id, doctorId: user.id }),
    ]);
    return Boolean(hasAppointment || hasShare);
  }
  return false;
}

export async function accessiblePatientIds(user) {
  if (!user) return [];
  if (user.role === 'supervisor') return null; // unrestricted
  if (user.role === 'worker') return Patient.find({ createdBy: user.id }).distinct('id');
  if (user.role === 'patient') return user.patientId ? [user.patientId] : [];
  if (user.role === 'doctor') {
    const [appointments, shares] = await Promise.all([
      Appointment.find({ doctorId: user.id }).distinct('patientId'),
      Share.find({ doctorId: user.id }).distinct('patientId'),
    ]);
    return [...new Set([...appointments, ...shares])];
  }
  return [];
}
