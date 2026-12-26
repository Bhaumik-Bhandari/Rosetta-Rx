/**
 * @file client/src/db/repos/notifications.js - Reads and writes local notifications records.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain This repository gives screens one place to read and save notifications in IndexedDB. It keeps storage details out of the UI so the records remain available offline.
 * @dependsOn client/src/db/db.js
 * @usedBy client notifications screens and sync
 * @contract shared/schemas and docs/CONTRACTS.md
 * @status real
 */
import { db } from '../db.js';

export function getNotification(id) { return db.notifications.get(id); }
export function listNotifications() { return db.notifications.toArray(); }
export function saveNotification(record) { return db.notifications.put(record); }
