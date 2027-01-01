import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { db } from '../../../db/db.js';
import { validVisitNote } from '../../../../../shared/visit/validateNote.js';
import { newWarnings, proposedItems, saveConfirmedVisit } from '../visitData.js';
import { decideVisitChange } from '../visitDecisions.js';

const patient = { id: 'local-patient', dob: '1980-01-01', allergies: [] };
const medicine = { id: 'item', rawText: 'TestDrugA', salts: [], candidates: [], readConfidence: 1,
  readStatus: 'confirmed', status: 'active', dose: { perTakeCount: 1, timesPerDay: 1, asNeeded: false, pattern: ['morning'] } };
const now = '2027-01-01T10:00:00.000Z';
const note = { id: 'note', patientId: patient.id, note: 'Demo note', sharedConsentAt: now, confirmedAt: now,
  changes: [{ medicineId: medicine.id, action: 'stop' }] };
beforeAll(async () => {
  vi.stubGlobal('window', { Event: globalThis.Event, dispatchEvent: () => {} });
  await db.open();
  await db.family_profiles.put({ ...patient, ownerId: 'owner' });
  await db.prescriptions.put({ id: 'rx', patientId: patient.id, status: 'confirmed', version: 1, items: [medicine] });
});
afterAll(async () => { await db.delete(); vi.unstubAllGlobals(); });

describe('visit workflow', () => {
  it('requires confirmation and keeps proposals separate from the schedule', async () => {
    expect(validVisitNote({ ...note, confirmedAt: '' })).toBe(false);
    expect(proposedItems([medicine], note.changes)).toEqual([]);
    await saveConfirmedVisit(note, 'owner');
    await expect(saveConfirmedVisit(note, 'owner')).rejects.toThrow('cannot be edited');
    expect((await db.prescriptions.get('rx')).items[0].status).toBe('active');
  });
  it('changes the schedule only after patient acceptance', async () => {
    await decideVisitChange(note, 0, true, patient, { drugs: [], interactions: [] }, 'owner');
    expect((await db.prescriptions.get('rx')).items[0].status).toBe('stopped');
    expect((await db.visit_notes.get(note.id)).changes[0].action).toBe('stop');
    expect((await db.meta.get('visitDecisions:note')).value[0]).toBe('accepted');
    await decideVisitChange(note, 0, true, patient, { drugs: [], interactions: [] }, 'owner');
  });
  it('shows only new findings before confirmation', () => {
    const old = { unresolved: [{ itemId: 'a' }] };
    const next = { unresolved: [{ itemId: 'a' }], allergyHits: [{ itemId: 'b' }] };
    expect(newWarnings(old, next).map((w) => w.kind)).toEqual(['allergyHits']);
  });
});

it('queues a confirmed note for a synced patient without changing medicines', async () => {
  const remote = { ...note, id: 'remote-note', patientId: 'remote-patient' };
  await saveConfirmedVisit(remote, 'owner');
  const queued = await db.changes.where('recordId').equals(remote.id).first();
  expect(queued).toMatchObject({ entity: 'note', op: 'create', synced: false, value: remote });
  expect(await db.prescriptions.where('patientId').equals(remote.patientId).count()).toBe(0);
});
