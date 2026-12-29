/**
 * @file client/src/auth/__tests__/session.test.js - Checks cached login persistence.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain A valid session must survive closing and reopening the IndexedDB database. Expired sessions are rejected and removed before protected pages use them.
 * @dependsOn fake-indexeddb, Dexie database and session.js
 * @usedBy client test command
 * @contract cached session expiry
 * @status real
 */
import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { db } from '../../db/db.js';
import { clearSession, getSession, saveSession } from '../session.js';

beforeAll(async () => { await db.open(); });
afterEach(async () => { await clearSession(); });
afterAll(async () => { await db.delete(); });

describe('cached login session', () => {
  it('survives closing and reopening IndexedDB', async () => {
    const session = {
      token: 'demo-token',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      user: { id: 'demo-user', role: 'patient' },
    };
    await saveSession(session);
    db.close();
    await db.open();

    expect(await getSession()).toEqual(session);
  });

  it('removes an expired session before returning it', async () => {
    await saveSession({ token: 'expired-token', expiresAt: new Date(Date.now() - 1_000).toISOString(), user: { id: 'demo-user' } });

    expect(await getSession()).toBeNull();
    expect(await db.meta.get('session')).toBeUndefined();
  });
});
