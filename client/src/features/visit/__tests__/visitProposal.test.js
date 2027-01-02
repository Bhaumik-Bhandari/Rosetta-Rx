import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { db } from '../../../db/db.js';
import { buildSafetyReport } from '../../../engine/index.js';
import { medicineCards } from '../../safety/medicineCards.js';
import { patientReport } from '../../safety/patientReport.js';
import { buildTodayView } from '../../today/todaySchedule.js';
import { newWarnings, proposedItems, saveConfirmedVisit, warningReport } from '../visitData.js';
import { decideVisitChange } from '../visitDecisions.js';

// Fictional test data only.
const patient = { id: 'p', dob: '1980-01-01', allergies: [] };
const kb = {
  drugs: [{ drugId: 'one', brand: 'TestBrand', salts: [{ salt: 'TestDrugA', strengthMg: 60 }],
    maxDailyMgBySalt: { TestDrugA: 100 }, verified: true }],
  interactions: [{ a: 'TestDrugX', b: 'TestDrugY', severity: 'moderate' }],
};
const med = (id, units = 1, extra = {}) => ({ id, rawText: id, resolvedDrugId: 'one', salts: kb.drugs[0].salts,
  dose: { perTakeCount: units, timesPerDay: 1, asNeeded: false, pattern: ['morning'] },
  status: 'active', readStatus: 'confirmed', ...extra });
const report = (items) => buildSafetyReport([{ items }], patient, kb);
const added = (current, changes) => newWarnings(report(current), report(proposedItems(current, changes)));

const now = '2027-01-01T10:00:00.000Z';
const note = { id: 'n', patientId: 'p', note: 'Private demo note', diagnosis: 'Demo diagnosis',
  sharedConsentAt: now, confirmedAt: now, changes: [{ action: 'add', medicine: med('b') }] };
const declined = { ...note, id: 'n2', changes: [{ action: 'stop', medicineId: 'a' }] };

const scheduled = async () => {
  const records = await db.prescriptions.where('patientId').equals('p').toArray();
  const view = buildTodayView(patientReport(records, patient, kb.drugs, kb.interactions).records, [], new Date());
  return view.entries.map((entry) => entry.item.id).sort();
};
const stored = async () => [await db.prescriptions.toArray(), await db.changes.toArray()];
const network = vi.fn();

beforeAll(async () => {
  vi.stubGlobal('fetch', network);
  await db.family_profiles.put({ ...patient, ownerId: 'owner' });
  await db.prescriptions.put({ id: 'rx', patientId: 'p', status: 'confirmed', version: 1,
    createdAt: '2026-01-01T00:00:00.000Z', items: [med('a')] });
});
afterAll(async () => { await db.delete(); vi.unstubAllGlobals(); });

describe('visit proposal', () => {
  it('shows a clash as a sentence before confirmation', () => {
    const warnings = added([med('a')], note.changes);
    const cards = medicineCards([{ id: 'new', items: [med('a'), med('b')], safety: warningReport(warnings) }]);
    expect(cards.some((card) => card.text.includes('120 mg'))).toBe(true);
    expect(cards.every((card) => !card.text.includes('{'))).toBe(true);
  });

  it('counts a raised total as a new warning', () => {
    const current = [med('a'), med('b')];
    const warnings = added(current, [{ action: 'change', medicineId: 'b', medicine: med('c', 2) }]);
    expect(warnings.find((w) => w.kind === 'duplicates').value.totalDailyMg).toBe(180);
    expect(added(current, [])).toEqual([]);
  });

  it('warns when the proposed medicine has no strength', () => {
    const unknown = med('b', 1, { resolvedDrugId: undefined, salts: [{ salt: 'TestDrugA' }] });
    const warnings = added([med('a')], [{ action: 'add', medicine: unknown }]);
    expect(warnings.find((w) => w.kind === 'duplicates').value.incomplete).toBe(true);
  });

  it('leaves the schedule alone until the patient accepts', async () => {
    await saveConfirmedVisit(note, 'owner');
    expect(await scheduled()).toEqual(['a']);
    await decideVisitChange(note, 0, true, patient, kb, 'owner');
    expect(await scheduled()).toEqual(['a', 'b']);
  });

  it('changes nothing on decline and sends nothing over the network', async () => {
    await saveConfirmedVisit(declined, 'owner');
    const before = await stored();
    await decideVisitChange(declined, 0, false, patient, kb, 'owner');
    expect(await stored()).toEqual(before);
    expect(network).not.toHaveBeenCalled();
  });

  it('records findings across separate prescriptions when a change is accepted', async () => {
    const otherPatient = { ...patient, id: 'cross-record-patient' };
    const proposed = { ...note, id: 'cross-record-note', patientId: otherPatient.id,
      changes: [{ action: 'add', medicine: med('cross-new') }] };
    await db.family_profiles.put({ ...otherPatient, ownerId: 'owner' });
    await db.prescriptions.put({ id: 'cross-rx', patientId: otherPatient.id, status: 'confirmed',
      version: 1, items: [med('cross-old')] });
    await saveConfirmedVisit(proposed, 'owner');
    await decideVisitChange(proposed, 0, true, otherPatient, kb, 'owner');
    const records = await db.prescriptions.where('patientId').equals(otherPatient.id).toArray();
    const added = records.find((record) => record.items.some((item) => item.id === 'cross-new'));
    expect(added.safety.duplicates[0]).toMatchObject({ totalDailyMg: 120, exceedsLimit: true });
    expect(added.safety.duplicates[0].items).toEqual(expect.arrayContaining(['cross-old', 'cross-new']));
    expect(added.safety.schedule.every((entry) => entry.itemId === 'cross-new')).toBe(true);
  });
});
