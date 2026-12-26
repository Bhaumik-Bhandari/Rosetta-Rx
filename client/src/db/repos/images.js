/**
 * @file client/src/db/repos/images.js - Reads and writes local images records.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain This repository gives screens one place to read and save images in IndexedDB. It keeps storage details out of the UI so the records remain available offline.
 * @dependsOn client/src/db/db.js
 * @usedBy client images screens and sync
 * @contract shared/schemas and docs/CONTRACTS.md
 * @status real
 */
import { db } from '../db.js';

export function getImage(id) { return db.images.get(id); }
export function listImages() { return db.images.toArray(); }
export function saveImage(record) { return db.images.put(record); }
