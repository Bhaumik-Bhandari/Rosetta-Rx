/** @file client/src/db/repos/patients.js - Stores patients locally and queues new records for sync. @owner A @author A (written with ChatGPT during the foundation task) @explain Patient creation and its outbox entry share an IndexedDB transaction, so offline work cannot be lost between writes. Server reads can refresh the local cache when connected. @dependsOn db.js, meta.js, apiClient.js @usedBy patient screens @contract patient and change schemas @status real */
import { db } from '../db.js';
import { nextDeviceClock } from './meta.js';
import { apiRequest } from '../../services/apiClient.js';
import { getSession } from '../../auth/session.js';
import { accessiblePatients, canOpenPatient, rememberPatientAccess } from './patientAccess.js';

export async function listPatients() {
  const session = await getSession();
  if (!session) return [];
  if (navigator.onLine) {
    try {
      const { patients } = await apiRequest('/patients');
      await rememberPatientAccess(session, patients);
      await db.transaction('rw', db.patients, db.changes, db.meta, async () => {
        for (const patient of patients) {
          if (await db.meta.get('deletedPatient:' + patient.id)) continue;
          const pending = await db.changes.where('recordId').equals(patient.id).filter((change) => change.entity === 'patient' && !change.synced).count();
          if (!pending) await db.patients.put(patient);
        }
      });
    } catch { /* Keep the offline cache available when the server cannot be reached. */ }
  }
  return accessiblePatients(session, await db.patients.toArray());
}

export async function getPatient(id) {
  if (!id) return undefined;
  const session = await getSession();
  const patient = (await db.patients.get(id)) || (await db.family_profiles.get(id));
  return await canOpenPatient(session, patient) ? patient : undefined;
}

export async function createPatient(fields, userId) {
  const now = new Date().toISOString();
  const patient = { ...fields, id: crypto.randomUUID(), createdBy: userId, createdAt: now, updatedAt: now, version: 1 };
  const clock = await nextDeviceClock();
  const change = { id: crypto.randomUUID(), entity: 'patient', recordId: patient.id, field: '*', value: patient, op: 'create', ...clock, userId, baseVersion: 0, ts: now, priority: 'normal', synced: false };
  await db.transaction('rw', db.patients, db.changes, async () => {
    await db.patients.add(patient);
    await db.changes.add(change);
  });
  window.dispatchEvent(new window.Event('rosetta-queued'));
  return patient;
}
