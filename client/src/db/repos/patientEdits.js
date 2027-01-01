/**
 * @file client/src/db/repos/patientEdits.js - Saves patient field edits locally.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Each changed field gets its own queued change. The local patient and outbox entries are written together for offline editing.
 * @dependsOn Dexie and meta.js
 * @usedBy PatientEditPage.jsx and ConflictsPage.jsx
 * @contract Patient and Change
 * @status real
 */
import { db } from '../db.js';
import { nextDeviceClock } from './meta.js';

export const editableFields = ['name', 'dob', 'village', 'phone', 'caregiverName', 'allergies', 'conditions'];

export async function queuePatientFields(patient, fields, userId) {
  const changes = [];
  const updated = { ...patient, fieldVersions: { ...patient.fieldVersions } };
  for (const field of editableFields) {
    if (!(field in fields) || JSON.stringify(patient[field] ?? '') === JSON.stringify(fields[field] ?? '')) continue;
    const baseVersion = Number(updated.fieldVersions[field] || 0);
    const clock = await nextDeviceClock();
    changes.push({
      id: crypto.randomUUID(), entity: 'patient', recordId: patient.id, field, value: fields[field],
      op: 'set', ...clock, userId, baseVersion, ts: new Date().toISOString(), priority: 'normal', synced: false,
    });
    updated[field] = fields[field];
    updated.fieldVersions[field] = baseVersion + 1;
  }
  if (!changes.length) return;
  updated.version = Number(patient.version || 0) + changes.length;
  updated.updatedAt = new Date().toISOString();
  await db.transaction('rw', db.patients, db.changes, async () => {
    await db.patients.put(updated);
    await db.changes.bulkAdd(changes);
  });
  window.dispatchEvent(new window.Event('rosetta-queued'));
}
