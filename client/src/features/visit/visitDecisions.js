import { db } from '../../db/db.js';
import { nextDeviceClock } from '../../db/repos/meta.js';
import { isLocalFamilyProfile } from '../../db/repos/familyProfiles.js';
import { buildSafetyReport } from '../../engine/index.js';

export async function decideVisitChange(note, index, accepted, patient, kb, userId) {
  const local = await isLocalFamilyProfile(patient.id);
  const clock = local ? null : await nextDeviceClock();
  const secondClock = local ? null : await nextDeviceClock();
  await db.transaction('rw', db.visit_notes, db.prescriptions, db.changes, db.meta, async () => {
    const saved = await db.visit_notes.get(note.id);
    if (!saved || saved.patientId !== patient.id || !saved.changes[index]) throw new Error('Visit change unavailable.');
    const key = 'visitDecisions:' + note.id;
    const decisions = (await db.meta.get(key))?.value || {};
    if (Object.hasOwn(decisions, index)) return;
    const change = saved.changes[index];
    const records = await db.prescriptions.where('patientId').equals(patient.id).toArray();
    const queue = async (recordId, field, value, op, baseVersion, deviceClock) => {
      if (local) return;
      await db.changes.add({ id: crypto.randomUUID(), entity: 'prescription', recordId, field, value, op,
        ...deviceClock, userId, baseVersion, ts: new Date().toISOString(), priority: 'normal', synced: false });
    };
    if (accepted && ['stop','change'].includes(change.action)) {
      const record = records.find((r) => r.items?.some((i) => i.id === change.medicineId));
      const item = record?.items.find((i) => i.id === change.medicineId);
      if (!item || item.status === 'stopped') throw new Error('Medicine changed since the visit. Review the current list.');
      const baseVersion = record.version;
      record.items = record.items.map((i) => i.id === item.id ? { ...i, status: 'stopped' } : i);
      record.version++;
      record.safety = buildSafetyReport([record], patient, kb);
      await db.prescriptions.put(record);
      const pending = await db.changes.where('recordId').equals(record.id)
        .filter((c) => !c.synced && c.entity === 'prescription' && c.op === 'create').first();
      if (pending) await db.changes.update(pending.id, { value: record });
      else await queue(record.id, 'status', { itemId: item.id, status: 'stopped' }, 'set', baseVersion, clock);
    }
    if (accepted && ['add','change'].includes(change.action)) {
      const item = { ...change.medicine, status: 'active', readStatus: 'confirmed' };
      if (records.some((r) => r.items?.some((i) => i.id === item.id))) throw new Error('Medicine already exists.');
      const record = { id: crypto.randomUUID(), patientId: patient.id, source: 'manual', items: [item],
        status: 'confirmed', createdBy: userId, createdAt: new Date().toISOString(), version: 1 };
      record.safety = buildSafetyReport([record], patient, kb);
      await db.prescriptions.add(record);
      await queue(record.id, '*', record, 'create', 0, secondClock);
    }
    decisions[index] = accepted ? 'accepted' : 'declined';
    await db.meta.put({ key, value: decisions });
  });
  if (!local) window.dispatchEvent(new window.Event('rosetta-queued'));
}
