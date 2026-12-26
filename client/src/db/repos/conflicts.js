/**
 * @file client/src/db/repos/conflicts.js - Reads and writes local conflicts records.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain This repository gives screens one place to read and save conflicts in IndexedDB. It keeps storage details out of the UI so the records remain available offline.
 * @dependsOn client/src/db/db.js
 * @usedBy client conflicts screens and sync
 * @contract shared/schemas and docs/CONTRACTS.md
 * @status real
 */
import { db } from '../db.js';

export function getConflict(id) { return db.conflicts.get(id); }
export function listConflicts() { return db.conflicts.toArray(); }
export function saveConflict(record) { return db.conflicts.put(record); }
