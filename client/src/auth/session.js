/** @file client/src/auth/session.js - Caches a fixed-expiry login session in Dexie. @owner A @author A (written with ChatGPT during the foundation task) @explain The session stores the token and user in IndexedDB rather than localStorage. Expired sessions are deleted before the app returns them. @dependsOn client/src/db/db.js @usedBy LoginPage, Guards, Layout, API client @contract none @status real */
import { db } from '../db/db.js';

const SESSION_KEY = 'session';

export async function saveSession(session) {
  await db.meta.put({ key: SESSION_KEY, value: session });
}

export async function getSession() {
  const entry = await db.meta.get(SESSION_KEY);
  if (!entry?.value || !Number.isFinite(Date.parse(entry.value.expiresAt)) || Date.parse(entry.value.expiresAt) <= Date.now()) {
    await db.meta.delete(SESSION_KEY);
    return null;
  }
  return entry.value;
}

export async function clearSession() {
  await db.meta.delete(SESSION_KEY);
}
