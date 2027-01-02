/** @file client/src/db/db.js - Defines the versioned offline database. @explain Dexie stores patient and prescription records, image blobs, sync outbox entries, conflicts, appointments, notifications, knowledge-base rows, metadata, and local dose logs. Version 2 adds an empty dose log table for existing installs. @dependsOn Dexie @usedBy client repositories, session, sync status and Today @contract shared schemas and docs/CONTRACTS.md @status real */
import Dexie from 'dexie';

export const db = new Dexie('rosetta-rx');
db.version(1).stores({
  patients: 'id, name, village, updatedAt',
  prescriptions: 'id, patientId, createdAt, status',
  images: 'id, prescriptionId',
  changes: 'id, entity, recordId, priority, lamport, synced',
  conflicts: 'id, entity, recordId, status',
  appointments: 'id, patientId, doctorId, slotStart, status',
  notifications: 'id, userId, createdAt, readAt',
  kb_drugs: 'drugId, brand',
  kb_interactions: '++id, a, b',
  meta: 'key',
});

db.version(2).stores({
  dose_logs: 'id, patientId, prescriptionId, itemId, slot, scheduledFor, status, &[patientId+prescriptionId+itemId+slot+scheduledFor]',
}).upgrade(() => {
  // Dose history is device-local; the upgrade creates an empty table for existing installs.
});

db.version(3).stores({
  family_profiles: 'id, ownerId',
}).upgrade(() => {
  // Additional family profiles are kept on this device.
});
// Confirmed visit notes are immutable. Lock state is stored in metadata.
db.version(4).stores({ visit_notes: 'id, patientId, confirmedAt', visit_appointments: 'id, patientId, slotStart' });
// Ingredient classes for allergy checks.
db.version(5).stores({ kb_ingredients: 'id, name' });
