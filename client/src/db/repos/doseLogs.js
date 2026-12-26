/**
 * @file client/src/db/repos/doseLogs.js - Stores local dose actions for the patient Today screen.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Dose actions are written to IndexedDB so taken status survives an offline reload. This repository deliberately does not add them to the sync outbox.
 * @dependsOn client/src/db/db.js
 * @usedBy client/src/features/today/TodayPage.jsx
 * @contract DoseLog in docs/CONTRACTS.md
 * @status real
 */
import { db } from '../db.js';

export function listDoseLogs(patientId) {
  return db.dose_logs.where('patientId').equals(patientId).toArray();
}

export async function saveDoseLog(log) {
  const identity = [log.patientId, log.prescriptionId, log.itemId, log.slot, log.scheduledFor];
  const previous = await db.dose_logs.where('[patientId+prescriptionId+itemId+slot+scheduledFor]').equals(identity).first();
  return db.dose_logs.put({ ...log, id: previous?.id || log.id || crypto.randomUUID() });
}

export function removeDoseLog(id) {
  return db.dose_logs.delete(id);
}