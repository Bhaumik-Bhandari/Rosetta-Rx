import { db } from '../db.js';
import { nextDeviceClock } from './meta.js';
import { isLocalFamilyProfile } from './familyProfiles.js';

export async function removePatientLocally(patientId, userId, { remote = false } = {}) {
  const localOnly = await isLocalFamilyProfile(patientId);
  const patient = localOnly ? await db.family_profiles.get(patientId) : await db.patients.get(patientId);
  if (!remote && (!patient || (!localOnly && patient.createdBy !== userId && patient.id !== userId))) {
    const session = await (await import('../../auth/session.js')).getSession();
    if (!patient || !(session?.user.role === 'supervisor' || (session?.user.role === 'patient' && session.user.patientId === patientId)))
      throw new Error('Patient deletion is not permitted.');
  }
  const clock = await nextDeviceClock();
  await db.transaction('rw', db.patients, db.family_profiles, db.prescriptions, db.images,
    db.changes, db.conflicts, db.dose_logs, db.visit_notes, db.visit_appointments, db.meta, async () => {
      const records = await db.prescriptions.where('patientId').equals(patientId).toArray();
      for (const record of records) {
        await db.images.where('prescriptionId').equals(record.id).delete();
        if (record.imageRef) {
          await db.meta.delete('photoConsent:' + record.imageRef);
          await db.meta.delete('uploadedImage:' + record.imageRef);
        }
        await db.changes.where('recordId').equals(record.id).delete();
      }
      await db.prescriptions.where('patientId').equals(patientId).delete();
      const notes = await db.visit_notes.where('patientId').equals(patientId).toArray();
      for (const note of notes) {
        await db.changes.where('recordId').equals(note.id).delete();
        await db.meta.delete('visitDecisions:' + note.id);
      }
      await db.visit_notes.where('patientId').equals(patientId).delete();
      await db.visit_appointments.where('patientId').equals(patientId).delete();
      const lock = await db.meta.get('visitLock');
      if (lock?.value?.patientId === patientId) {
        await db.meta.delete('visitLock');
        if (typeof window !== 'undefined') window.localStorage?.removeItem('rosetta-visit-locked');
      }
      await db.dose_logs.where('patientId').equals(patientId).delete();
      await db.meta.filter((entry) => entry.key.startsWith('refill:' + patientId + ':') ||
        (entry.key.startsWith('bagCheck:') && entry.key.endsWith(':' + patientId))).delete();
      await db.conflicts.filter((row) => row.recordId === patientId || row.patientId === patientId).delete();
      await db.changes.where('recordId').equals(patientId).delete();
      await db.patients.delete(patientId);
      await db.family_profiles.delete(patientId);
      if (!localOnly) {
        await db.meta.put({ key: 'deletedPatient:' + patientId, value: true });
        if (!remote) await db.changes.add({ id: crypto.randomUUID(), entity: 'patient', recordId: patientId, field: '*',
          value: null, op: 'delete', ...clock, userId, baseVersion: 0, ts: new Date().toISOString(),
          priority: 'urgent', synced: false });
      }
    });
  if (!remote) window.dispatchEvent(new window.Event('rosetta-queued'));
}
