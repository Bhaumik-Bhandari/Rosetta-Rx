import { db } from '../../db/db.js';
import { nextDeviceClock } from '../../db/repos/meta.js';
import { isLocalFamilyProfile } from '../../db/repos/familyProfiles.js';
import { getPatient } from '../../db/repos/patients.js';
import { listPatientPrescriptions } from '../../db/repos/prescriptions.js';
import { listDrugs, listInteractions, listIngredients } from '../../db/repos/kb.js';
import { buildSafetyReport } from '../../engine/index.js';
import { validVisitNote } from '../../../../shared/visit/validateNote.js';

export async function loadVisitData(patientId) {
  const [patient, records, drugs, interactions, ingredients] = await Promise.all([
    getPatient(patientId), listPatientPrescriptions(patientId), listDrugs(), listInteractions(), listIngredients(),
  ]);
  const items = records.filter((r) => r.status === 'confirmed').flatMap((r) =>
    (r.items || []).filter((i) => i.status !== 'stopped').map((i) => ({ ...i, recordId: r.id })));
  return { patient, items, drugs, interactions, ingredients,
    report: buildSafetyReport([{ items }], patient, { drugs, interactions, ingredients }) };
}

export function proposedItems(items, changes) {
  return changes.reduce((result, change) => {
    if (change.action === 'stop' || change.action === 'change')
      result = result.filter((item) => item.id !== change.medicineId);
    if (change.action === 'add' || change.action === 'change') result.push(change.medicine);
    return result;
  }, [...items]);
}

export function newWarnings(before, after) {
  const keys = (report) => ['duplicates','interactions','allergyHits','unresolved'].flatMap((kind) =>
    (report?.[kind] || []).map((value) => ({ kind, value, key: kind + ':' + JSON.stringify(value) })));
  const existing = new Set(keys(before).map((entry) => entry.key));
  return keys(after).filter((entry) => !existing.has(entry.key));
}

// Rebuilds the report shape from the new findings only, so they can be shown as sentences.
export function warningReport(warnings) {
  const report = { duplicates: [], interactions: [], allergyHits: [], unresolved: [] };
  for (const { kind, value } of warnings) report[kind].push(value);
  return report;
}

export async function saveConfirmedVisit(note, userId) {
  if (!validVisitNote(note)) throw new Error('Complete the visit note first.');
  const local = await isLocalFamilyProfile(note.patientId);
  const clock = local ? null : await nextDeviceClock();
  await db.transaction('rw', db.visit_notes, db.changes, async () => {
    if (await db.visit_notes.get(note.id)) throw new Error('A confirmed note cannot be edited.');
    await db.visit_notes.add(note);
    if (!local) await db.changes.add({ id: crypto.randomUUID(), entity: 'note', recordId: note.id,
      field: '*', value: note, op: 'create', ...clock, userId, baseVersion: 0,
      ts: new Date().toISOString(), priority: 'normal', synced: false });
  });
  if (!local) window.dispatchEvent(new window.Event('rosetta-queued'));
}
