/**
 * @file client/src/db/repos/changes.js - Reads and writes local changes records.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain This repository gives screens one place to read and save changes in IndexedDB. It keeps storage details out of the UI so the records remain available offline.
 * @dependsOn client/src/db/db.js
 * @usedBy client changes screens and sync
 * @contract shared/schemas and docs/CONTRACTS.md
 * @status real
 */
import { db } from '../db.js';

export function getChange(id) { return db.changes.get(id); }
export function listChanges() { return db.changes.toArray(); }
export function saveChange(record) { return db.changes.put(record); }
