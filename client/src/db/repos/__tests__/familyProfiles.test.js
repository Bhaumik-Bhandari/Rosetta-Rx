/**
 * @file client/src/db/repos/__tests__/familyProfiles.test.js - Checks local profile selection.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The tests exercise profile creation and switching with in-memory storage. The selected profile falls back to the account profile when unavailable.
 * @dependsOn familyProfiles.js and Vitest
 * @usedBy client test command
 * @contract Patient fields
 * @status real
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const storage = vi.hoisted(() => {
  const profiles = new Map();
  const meta = new Map();
  return { profiles, meta, db: {
    family_profiles: {
      get: async (id) => profiles.get(id),
      add: async (row) => profiles.set(row.id, row),
      put: async (row) => profiles.set(row.id, row),
      where: () => ({ equals: (owner) => ({ toArray: async () => [...profiles.values()].filter((row) => row.ownerId === owner) }) }),
    },
    meta: { get: async (key) => meta.get(key), put: async (row) => meta.set(row.key, row) },
  } };
});
vi.mock('../../db.js', () => ({ db: storage.db }));
import { createFamilyProfile, getActivePatientId, listFamilyProfiles, selectFamilyProfile, updateFamilyProfile } from '../familyProfiles.js';

const session = { user: { id: 'account', patientId: 'primary' } };
beforeEach(() => {
  storage.profiles.clear(); storage.meta.clear();
  vi.stubGlobal('crypto', { randomUUID: () => 'family-id' });
});

describe('local family profiles', () => {
  it('creates, selects and updates a profile for the account', async () => {
    const profile = await createFamilyProfile(session, { name: 'Demo Family Member' });
    expect(await listFamilyProfiles('account')).toEqual([profile]);
    expect(await getActivePatientId(session)).toBe('primary');
    await selectFamilyProfile(session, profile.id);
    expect(await getActivePatientId(session)).toBe(profile.id);
    await updateFamilyProfile(session, profile.id, { name: 'Updated Demo' });
    expect(storage.profiles.get(profile.id).name).toBe('Updated Demo');
    await selectFamilyProfile(session, 'primary');
    expect(await getActivePatientId(session)).toBe('primary');
  });
  it('falls back to the account profile for an unavailable selection', async () => {
    storage.meta.set('activePatient:account', { value: 'missing' });
    expect(await getActivePatientId(session)).toBe('primary');
  });
});
