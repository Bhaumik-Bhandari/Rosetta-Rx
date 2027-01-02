/** @file server/src/seed/supervisorDemo.js - Seeds idempotent fictional demo activity for the supervisor workspace. @owner A @author A (written with AI assistance) @explain Adds realistic hash-chained sync changes, one open two-device conflict, one archived patient tombstone, and scrubbed access logs so clinic supervisors see live data immediately on startup. @dependsOn Patient, Change, Conflict, DeletedPatient, AccessLog, hashChain @usedBy seed.js @contract supervisor API @status real */
import { randomUUID } from 'node:crypto';
import { Patient } from '../models/Patient.js';
import { Change } from '../models/Change.js';
import { Conflict } from '../models/Conflict.js';
import { DeletedPatient } from '../models/DeletedPatient.js';
import { AccessLog } from '../models/AccessLog.js';
import { GENESIS_HASH, hashChange } from '../services/hashChain.js';

export async function seedSupervisorDemo(users) {
  const worker = users.get('worker1@demo.test');
  const worker2 = users.get('worker2@demo.test');
  const doctor = users.get('dr.asha@demo.test');
  const supervisor = users.get('supervisor@demo.test');
  if (!worker || !supervisor) return;

  const patients = await Patient.find().sort({ createdAt: 1 }).lean();
  const now = Date.now();
  const minutesAgo = (m) => new Date(now - m * 60 * 1000).toISOString();

  // Seed hash-chained patient Change entries so Verify All Timelines validates real records.
  if (await Change.countDocuments() === 0 && patients.length > 0) {
    let cursor = 0;
    for (const [idx, patient] of patients.slice(0, 3).entries()) {
      const ts = minutesAgo(180 - idx * 35);
      const prevHash = GENESIS_HASH;
      const base = {
        id: `demo-seed-change-${idx + 1}`,
        entity: 'patient',
        recordId: patient.id,
        field: 'village',
        value: patient.village || 'Sample Village',
        op: 'set',
        deviceId: idx === 0 ? 'clinic-tablet-a' : 'field-phone-b',
        userId: worker.id,
        lamport: idx + 1,
        baseVersion: 0,
        ts,
        priority: 'normal',
        prevHash,
      };
      const hash = hashChange(base, prevHash);
      cursor += 1;
      await Change.create({ ...base, hash, patientId: patient.id, cursor });
    }
  }

  // Seed one open sync conflict for the supervisor/worker to review live.
  if (await Conflict.countDocuments() === 0 && patients.length > 0) {
    const target = patients[0];
    await Conflict.create({
      id: randomUUID(),
      entity: 'patient',
      recordId: target.id,
      patientId: target.id,
      field: 'village',
      status: 'open',
      candidates: [
        {
          value: target.village || 'Sample Village',
          deviceId: 'clinic-tablet-a',
          userId: worker.id,
          ts: minutesAgo(95),
          changeId: randomUUID(),
        },
        {
          value: `${target.village || 'Sample Village'} North`,
          deviceId: 'field-phone-b',
          userId: worker2?.id || worker.id,
          ts: minutesAgo(72),
          changeId: randomUUID(),
        },
      ],
    });
  }

  // Seed one deleted patient tombstone so the Tombstones list shows how device sync handles removals.
  if (await DeletedPatient.countDocuments() === 0) {
    await DeletedPatient.create({
      id: 'archived-demo-patient-001',
      createdBy: worker2?.id || worker.id,
      deletedBy: supervisor.id,
      deletedAt: minutesAgo(310),
    });
  }

  // Seed scrubbed privacy/access log entries across roles.
  if (await AccessLog.countDocuments() === 0 && patients.length > 0) {
    const first = patients[0];
    const second = patients[1] || first;
    const rows = [
      { actorId: worker.id, actorRole: 'worker', patientId: first.id, action: 'view_patient', targetId: first.id, detail: 'Routine clinic check-in', createdAt: minutesAgo(140) },
      { actorId: worker.id, actorRole: 'worker', patientId: second.id, action: 'view_timeline', targetId: second.id, detail: 'Reviewed allergy history', createdAt: minutesAgo(110) },
      { actorId: doctor?.id || null, actorRole: 'doctor', patientId: first.id, action: 'view_patient', targetId: first.id, detail: 'Pre-visit review', createdAt: minutesAgo(68) },
      { actorId: supervisor.id, actorRole: 'supervisor', patientId: first.id, action: 'audit_verify', targetId: first.id, detail: 'valid=true (1)', createdAt: minutesAgo(42) },
      { actorId: supervisor.id, actorRole: 'supervisor', patientId: null, action: 'patient_deleted', targetId: 'archived-demo-patient-001', detail: 'Archived duplicate demo case tombstone created.', createdAt: minutesAgo(310) },
    ];
    await AccessLog.insertMany(rows.map((row) => ({ id: randomUUID(), ...row })));
  }
}
