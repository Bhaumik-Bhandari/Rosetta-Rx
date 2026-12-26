/**
 * @file client/src/db/repos/prescriptions.js - Reads and writes local prescriptions records.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain This repository gives screens one place to read and save prescriptions in IndexedDB. It keeps storage details out of the UI so the records remain available offline.
 * @dependsOn client/src/db/db.js
 * @usedBy client prescriptions screens and sync
 * @contract shared/schemas and docs/CONTRACTS.md
 * @status real
 */
import { db } from '../db.js';
import { apiRequest } from '../../services/apiClient.js';
import { isLocalFamilyProfile } from './familyProfiles.js';

export function getPrescription(id) { return db.prescriptions.get(id); }
export function listPrescriptions() { return db.prescriptions.toArray(); }
export function savePrescription(record) { return db.prescriptions.put(record); }

export function listPatientPrescriptions(patientId) {
  return db.prescriptions.where('patientId').equals(patientId).toArray();
}

// Keep local edits when refreshing the server's existing patient timeline.
export async function refreshPatientPrescriptions(patientId) {
  if (await isLocalFamilyProfile(patientId)) return true;
  try {
    const { prescriptions } = await apiRequest('/patients/' + encodeURIComponent(patientId) + '/timeline');
    await db.transaction('rw', db.prescriptions, db.changes, async () => {
      for (const record of prescriptions) {
        if (record.patientId !== patientId) continue;
        const pending = await db.changes.where('recordId').equals(record.id).filter((change) => !change.synced).count();
        if (!pending) await db.prescriptions.put(record);
      }
    });
    return true;
  } catch { return false; }
}