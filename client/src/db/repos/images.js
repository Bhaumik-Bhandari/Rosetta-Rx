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

// Save the image and its draft together so review can resume after a reload.
export async function saveCapturedDraft(image, patientId, userId, isSample = false) {
  const id = crypto.randomUUID();
  const imageId = crypto.randomUUID();
  const draft = { id, patientId, source: 'photo', imageRef: imageId, items: [], status: 'draft', createdBy: userId, createdAt: new Date().toISOString(), version: 1 };
  await db.transaction('rw', db.images, db.prescriptions, async () => {
    await db.images.add({ id: imageId, prescriptionId: id, blob: image, isSample });
    await db.prescriptions.add(draft);
  });
  return draft;
}
