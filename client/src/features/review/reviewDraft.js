/**
 * @file client/src/features/review/reviewDraft.js - Stores unfinished review edits locally.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Review snapshots stay in IndexedDB with the existing draft. Reopened lines require confirmation again.
 * @dependsOn Dexie
 * @usedBy ReviewPage.jsx
 * @contract local review snapshot
 * @status real
 */
import { db } from '../../db/db.js';

const keyFor = (id) => 'reviewDraft:' + id;

export async function loadReviewDraft(id) {
  const entry = await db.meta.get(keyFor(id));
  if (!entry?.value || !Array.isArray(entry.value.lines)) return null;
  return {
    ...entry.value,
    lines: entry.value.lines.map((line) => ({ ...line, confirmed: false })),
  };
}

export function saveReviewDraft(id, lines, readerInfo, readerFailed = false, diagnosis = null) {
  return db.meta.put({ key: keyFor(id), value: { lines, readerInfo, readerFailed, diagnosis, updatedAt: new Date().toISOString() } });
}

export function clearReviewDraft(id) {
  return db.meta.delete(keyFor(id));
}
