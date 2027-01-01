import { Patient } from '../models/Patient.js';
import { Appointment } from '../models/Appointment.js';
import { Share } from '../models/Share.js';

export async function accessiblePatientIds(user) {
  if (user.role === 'supervisor') return Patient.distinct('id');
  if (user.role === 'worker') return Patient.distinct('id', { createdBy: user.id });
  if (user.role === 'patient') return Patient.distinct('id', { id: user.patientId || '__none__' });
  if (user.role === 'doctor') {
    const [appointments, shares] = await Promise.all([
      Appointment.distinct('patientId', { doctorId: user.id, samePhone: { $ne: true } }),
      Share.distinct('patientId', { doctorId: user.id })
    ]);
    return Patient.distinct('id', { id: { $in: [...new Set([...appointments, ...shares])] } });
  }
  return [];
}

export async function accessiblePatient(user, id) {
  if (typeof id !== 'string') return null;
  const ids = await accessiblePatientIds(user);
  return ids.includes(id) ? Patient.findOne({ id }) : null;
}

export function mayManagePatient(user, patient) {
  return Boolean(patient && (user.role === 'supervisor' ||
    (user.role === 'patient' && user.patientId === patient.id) ||
    (user.role === 'worker' && user.id === patient.createdBy)));
}

export function notFound(response) {
  return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient not found.' } });
}
