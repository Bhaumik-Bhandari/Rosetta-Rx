/**
 * @file client/src/sync/syncService.js - Sends queued changes and refreshes patient data.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The client sends local changes in priority and clock order. It retains failed changes for retry and refreshes scoped patient timelines after a successful connection.
 * @dependsOn Dexie, API client, existing patient and sync endpoints
 * @usedBy Layout.jsx and RecordsPage.jsx
 * @contract Change and Conflict in docs/CONTRACTS.md
 * @status real
 */
import { db } from '../db/db.js';
import { apiRequest } from '../services/apiClient.js';
import { removePatientLocally } from '../db/repos/deletePatient.js';
import { rememberPatientAccess } from '../db/repos/patientAccess.js';
import { getSession } from '../auth/session.js';

const rank = { urgent: 0, normal: 1, bulk: 2 };
let inFlight;

export function orderPending(changes) {
  return changes.filter((change) => !change.synced && !change.conflictId)
    .sort((a, b) => (rank[a.priority] ?? 3) - (rank[b.priority] ?? 3) || a.lamport - b.lamport);
}

async function createOrFind(path, value) {
  try {
    return await apiRequest(path, { method: 'POST', body: JSON.stringify(value) });
  } catch (error) {
    try {
      return await apiRequest(path + '/' + encodeURIComponent(value.id));
    } catch { throw error; }
  }
}

async function uploadImage(localId, patientId, record) {
  if (record.status !== 'confirmed' || !record.items?.length || record.items.some((item) => item.readStatus !== 'confirmed')) throw new Error('Confirm every line before uploading.');
  const key = 'uploadedImage:' + localId;
  if (!(await db.meta.get('photoConsent:' + localId))) throw new Error('Photo consent is required.');
  const saved = await db.meta.get(key);
  if (saved?.value) return saved.value;
  const image = await db.images.get(localId);
  if (!image?.blob) throw new Error('The saved image is unavailable.');
  const form = new FormData();
  form.append('patientId', patientId);
  form.append('consent', 'true');
  form.append('confirmed', 'true');
  form.append('image', image.blob, 'demo-prescription');
  const result = await apiRequest('/uploads', { method: 'POST', body: form });
  await db.meta.put({ key, value: result.imageRef });
  return result.imageRef;
}

function wireChange(change) {
  const wire = { ...change };
  delete wire.synced;
  delete wire.conflictId;
  return wire;
}

async function pushChange(change) {
  if (change.entity === 'note' && change.op === 'create') {
    const result = await apiRequest('/sync/push', { method: 'POST', body: JSON.stringify({ changes: [wireChange(change)] }) });
    if (!result.acked.includes(change.id)) throw new Error('Visit note was not acknowledged.');
    await db.changes.update(change.id, { synced: true });
    return;
  }
  if (change.entity === 'prescription' && change.op === 'set' && change.field === 'status') {
    await apiRequest('/prescriptions/' + encodeURIComponent(change.recordId) + '/status', {
      method: 'PATCH', body: JSON.stringify({ ...change.value, baseVersion: change.baseVersion })
    });
    await db.changes.update(change.id, { synced: true });
    return;
  }
  if (change.op === 'delete' && change.entity === 'patient') {
    try { await apiRequest('/patients/' + encodeURIComponent(change.recordId), { method: 'DELETE' }); }
    catch (error) { if (error.status !== 404) throw error; }
    await db.changes.update(change.id, { synced: true });
    return;
  }
  if (change.op === 'create' && change.entity === 'patient') {
    await createOrFind('/patients', change.value);
  } else if (change.op === 'create' && change.entity === 'prescription') {
    const value = { ...change.value };
    if (value.imageRef) value.imageRef = await uploadImage(value.imageRef, value.patientId, value);
    await createOrFind('/prescriptions', value);
    await db.changes.update(change.id, { synced: true });
    return;
  } else if (change.entity !== 'patient' || change.op !== 'set') {
    throw new Error('This change cannot be sent by the current patient sync.');
  }
  const result = await apiRequest('/sync/push', { method: 'POST', body: JSON.stringify({ changes: [wireChange(change)] }) });
  if (result.acked.includes(change.id)) {
    await db.changes.update(change.id, { synced: true });
    return;
  }
  if (result.conflicts.length) {
    await db.changes.update(change.id, { conflictId: result.conflicts[0] });
    return;
  }
  throw new Error('The change was not acknowledged.');
}

async function hasPending(entity, id) {
  return Boolean(await db.changes.where('recordId').equals(id).filter((change) => change.entity === entity && !change.synced).count());
}

async function pullPatientData() {
  const session = await getSession();
  let patients;
  try {
    ({ patients } = await apiRequest('/patients'));
  } catch (error) {
    if (error.status === 401 && session?.user.role === 'patient' && session.user.patientId) {
      await db.meta.put({ key: 'staleDemoPatient', value: session.user.patientId });
    }
    throw error;
  }
  if (session?.user.role === 'patient' && session.user.patientId && !patients.some((patient) => patient.id === session.user.patientId)) {
    await db.meta.put({ key: 'staleDemoPatient', value: session.user.patientId });
    throw new Error('The demo patient is no longer on this server.');
  }
  await rememberPatientAccess(session, patients);
  const { ids: deletedIds = [] } = await apiRequest('/deleted-patients');
  for (const id of deletedIds) {
    if (!(await db.meta.get('deletedPatient:' + id))) await removePatientLocally(id, session?.user.id, { remote: true });
  }
  await db.meta.put({ key: 'staleDemoPatient', value: null });
  for (const patient of patients) {
    if (await db.meta.get('deletedPatient:' + patient.id)) continue;
    const timeline = await apiRequest('/patients/' + encodeURIComponent(patient.id) + '/timeline');
    if (await db.meta.get('deletedPatient:' + patient.id)) continue;
    if (!(await hasPending('patient', patient.id))) await db.patients.put(timeline.patient);
    for (const record of timeline.prescriptions) {
      if (!(await hasPending('prescription', record.id))) await db.prescriptions.put(record);
    }
    if (session?.user.role !== 'doctor') {
      const { appointments } = await apiRequest('/visit-appointments?patientId=' + encodeURIComponent(patient.id));
      await db.transaction('rw', db.visit_appointments, async () => {
        await db.visit_appointments.where('patientId').equals(patient.id).delete();
        await db.visit_appointments.bulkPut(appointments);
      });
      const { notes } = await apiRequest('/visit-notes?patientId=' + encodeURIComponent(patient.id));
      for (const note of notes) {
        if (!(await hasPending('note', note.id))) await db.visit_notes.put(note);
      }
    }
    for (const change of timeline.changes) {
      const local = await db.changes.get(change.id);
      if (!local || local.synced) await db.changes.put({ ...change, synced: true });
    }
  }
  const { conflicts } = await apiRequest('/conflicts');
  await db.conflicts.bulkPut(conflicts);
  for (const conflict of conflicts.filter((item) => item.status === 'resolved')) {
    const waiting = await db.changes.where('recordId').equals(conflict.recordId)
      .filter((change) => change.conflictId === conflict.id && !change.synced).toArray();
    for (const change of waiting) await db.changes.update(change.id, { synced: true });
    if (waiting.length) {
      const { patient } = await apiRequest('/patients/' + encodeURIComponent(conflict.recordId));
      if (!(await hasPending('patient', patient.id))) await db.patients.put(patient);
    }
  }
}

async function runSync() {
  if (!navigator.onLine) return false;
  let succeeded = true;
  const session = await getSession();
  if (!session?.user?.id) return false;
  const pending = orderPending((await db.changes.toArray()).filter((change) => change.userId === session.user.id));
  const processed = new Set();
  for (const change of pending) {
    if (processed.has(change.id)) continue;
    try {
      if (change.entity === 'prescription' && change.op === 'create') {
        const dependency = pending.find((item) => item.entity === 'patient' && item.op === 'create' && item.recordId === change.value.patientId);
        if (dependency && !processed.has(dependency.id)) {
          await pushChange(dependency);
          processed.add(dependency.id);
        }
      }
      await pushChange(change);
      processed.add(change.id);
    } catch { succeeded = false; }
  }
  try {
    await pullPatientData();
    if (succeeded) await db.meta.put({ key: 'lastSync:' + session.user.id, value: new Date().toISOString() });
  } catch { succeeded = false; }
  return succeeded;
}

export function syncNow() {
  if (!inFlight) {
    inFlight = runSync().catch(() => false).then(async (ok) => {
      try {
        const session = await getSession();
        if (session?.user?.id) await db.meta.put({
          key: 'lastSyncAttempt:' + session.user.id,
          value: { at: new Date().toISOString(), outcome: ok ? 'complete' : navigator.onLine ? 'failed' : 'offline' },
        });
      } catch { /* A missing status update leaves the sync result unchanged. */ }
      window.dispatchEvent(new window.Event('rosetta-sync'));
      return ok;
    }).finally(() => { inFlight = null; });
  }
  return inFlight;
}

export function startSync() {
  let stopped = false;
  let timer;
  let delay = 2000;
  let generation = 0;
  async function tick() {
    if (stopped) return;
    const current = ++generation;
    const ok = await syncNow();
    if (stopped) return;
    if (current !== generation) return;
    delay = ok ? 30000 : Math.min(delay * 2, 60000);
    timer = window.setTimeout(tick, delay);
  }
  function reconnect() {
    window.clearTimeout(timer);
    delay = 2000;
    tick();
  }
  tick();
  window.addEventListener('online', reconnect);
  window.addEventListener('rosetta-queued', reconnect);
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    window.removeEventListener('online', reconnect);
    window.removeEventListener('rosetta-queued', reconnect);
  };
}
