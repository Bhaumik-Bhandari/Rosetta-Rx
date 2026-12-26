/**
 * @file client/src/db/repos/appointments.js - Reads and writes local appointments records.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain This repository gives screens one place to read and save appointments in IndexedDB. It keeps storage details out of the UI so the records remain available offline.
 * @dependsOn client/src/db/db.js
 * @usedBy client appointments screens and sync
 * @contract shared/schemas and docs/CONTRACTS.md
 * @status real
 */
import { db } from '../db.js';

export function getAppointment(id) { return db.appointments.get(id); }
export function listAppointments() { return db.appointments.toArray(); }
export function saveAppointment(record) { return db.appointments.put(record); }
