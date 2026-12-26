/**
 * @file client/src/db/repos/familyProfiles.js - Stores device-local family profiles.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain A signed-in account can keep additional fictional profiles on this device. The active profile is remembered locally.
 * @dependsOn Dexie and the session user
 * @usedBy FamilyPage.jsx and patient screens
 * @contract Patient fields, device-local family profiles
 * @status real
 */
import { db } from '../db.js';

export function listFamilyProfiles(userId) {
  return db.family_profiles.where('ownerId').equals(userId).toArray();
}

export async function isLocalFamilyProfile(id) {
  return Boolean(await db.family_profiles.get(id));
}

export async function getActivePatientId(session) {
  if (!session?.user?.patientId) return null;
  const saved = await db.meta.get('activePatient:' + session.user.id);
  if (!saved?.value || saved.value === session.user.patientId) return session.user.patientId;
  const profile = await db.family_profiles.get(saved.value);
  return profile?.ownerId === session.user.id ? profile.id : session.user.patientId;
}

export async function selectFamilyProfile(session, id) {
  if (id !== session.user.patientId) {
    const profile = await db.family_profiles.get(id);
    if (!profile || profile.ownerId !== session.user.id) throw new Error('Profile unavailable.');
  }
  await db.meta.put({ key: 'activePatient:' + session.user.id, value: id });
}

export async function createFamilyProfile(session, fields) {
  const now = new Date().toISOString();
  const profile = {
    ...fields, id: crypto.randomUUID(), ownerId: session.user.id,
    createdBy: session.user.id, createdAt: now, updatedAt: now, version: 1,
  };
  await db.family_profiles.add(profile);
  return profile;
}

export async function updateFamilyProfile(session, id, fields) {
  const profile = await db.family_profiles.get(id);
  if (!profile || profile.ownerId !== session.user.id) throw new Error('Profile unavailable.');
  await db.family_profiles.put({ ...profile, ...fields, updatedAt: new Date().toISOString(), version: profile.version + 1 });
}
