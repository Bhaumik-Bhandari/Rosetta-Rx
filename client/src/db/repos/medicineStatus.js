import { db } from '../db.js';
import { nextDeviceClock } from './meta.js';
import { isLocalFamilyProfile } from './familyProfiles.js';
import { buildSafetyReport } from '../../engine/index.js';

export async function setMedicineStatus(recordId, itemId, status, patient, kb, userId) {
  if (!['active','stopped','unsure'].includes(status)) throw new Error('Invalid status.');
  const clock = await nextDeviceClock();
  const localOnly = await isLocalFamilyProfile(patient.id);
  await db.transaction('rw', db.prescriptions, db.changes, async () => {
    const record = await db.prescriptions.get(recordId);
    if (!record || record.patientId !== patient.id || !record.items.some((item) => item.id === itemId))
      throw new Error('Medicine not found.');
    const baseVersion = record.version;
    record.items = record.items.map((item) => item.id === itemId ? { ...item, status } : item);
    record.version++;
    record.safety = buildSafetyReport([record], patient, kb);
    await db.prescriptions.put(record);
    if (localOnly) return;
    const pending = await db.changes.where('recordId').equals(recordId)
      .filter((c) => !c.synced && c.entity === 'prescription' && c.op === 'create').first();
    if (pending) {
      await db.changes.update(pending.id, { value: record });
    } else {
      await db.changes.add({ id: crypto.randomUUID(), entity: 'prescription', recordId, field: 'status',
        value: { itemId, status }, op: 'set', ...clock, userId, baseVersion,
        ts: new Date().toISOString(), priority: 'normal', synced: false });
    }
  });
  if (!localOnly) window.dispatchEvent(new window.Event('rosetta-queued'));
}
