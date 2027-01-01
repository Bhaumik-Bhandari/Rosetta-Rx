/**
 * @file client/src/db/repos/patientAccess.js - Tracks which cached patients an account may open.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The server supplies the list of patients visible to each account. Saving those IDs separately lets the same account reopen its records offline without showing another account's cache.
 * @dependsOn Dexie and the login session
 * @usedBy patient repository, route guard and sync service
 * @contract local access metadata
 * @status real
 */
import { db } from '../db.js';

export async function rememberPatientAccess(session, patients) {
  if (!session?.user?.id) return;
  await db.meta.put({ key: 'patientAccess:' + session.user.id, value: patients.map((patient) => patient.id) });
}

export async function canOpenPatient(session, patient) {
  if (!session?.user?.id || !patient) return false;
  const { user } = session;
  if (patient.ownerId) return patient.ownerId === user.id;
  if (user.role === 'patient') return patient.id === user.patientId;
  if (['worker', 'supervisor'].includes(user.role) && patient.createdBy === user.id) return true;
  const access = await db.meta.get('patientAccess:' + user.id);
  return (user.role === 'worker' || user.role === 'supervisor' || user.role === 'doctor')
    && Boolean(access?.value?.includes(patient.id));
}

export async function accessiblePatients(session, patients) {
  const allowed = await Promise.all(patients.map((patient) => canOpenPatient(session, patient)));
  return patients.filter((_, index) => allowed[index]);
}
