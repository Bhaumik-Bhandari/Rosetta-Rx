/** @file server/src/routes/sync.js - Pushes and pulls ordered device changes. @owner A @author A (written with ChatGPT during the foundation task) @explain The push path acknowledges duplicate ids, applies independent patient-field edits, and opens conflicts for stale same-field edits. Accepted changes are appended to a server hash chain in urgent, normal, then bulk priority order. @dependsOn Change and Conflict models, Patient model, hashChain service @usedBy server/src/app.js @contract shared/schemas/change.schema.json @status real @nextOwner B */
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { authenticate } from '../middleware/auth.js';
import { Change } from '../models/Change.js';
import { Conflict } from '../models/Conflict.js';
import { saveVisitNote, appendNoteChange } from '../services/visitNoteService.js';
import { Patient } from '../models/Patient.js';
import { accessiblePatientIds, mayManagePatient } from '../services/patientAccess.js';
import { GENESIS_HASH, hashChange } from '../services/hashChain.js';

export const syncRouter = Router();
syncRouter.use(authenticate);
const priorityRank = { urgent: 0, normal: 1, bulk: 2 };

syncRouter.post('/sync/push', async (request, response, next) => {
  try {
    const changes = Array.isArray(request.body?.changes) ? [...request.body.changes] : [];
    if (changes.length > 200) return response.status(413).json({ error: { code: 'BATCH_TOO_LARGE', message: 'Sync batches may contain at most 200 changes.' } });
    changes.sort((a, b) => (priorityRank[a.priority] ?? 9) - (priorityRank[b.priority] ?? 9) || a.lamport - b.lamport);
    const acked = [];
    const conflicts = [];
    for (const change of changes) {
      if (!change?.id || !change.recordId || !change.field || !['set', 'create', 'delete'].includes(change.op)) continue;
      if (change.entity === 'note') {
        if (typeof change.value?.patientId !== 'string' || typeof change.recordId !== 'string') continue;
        const patient = await Patient.findOne({ id: change.value?.patientId });
        if (!mayManagePatient(request.user, patient) || !change.id || !change.deviceId ||
            !Number.isInteger(change.lamport) || change.lamport < 1 ||
            !Number.isInteger(change.baseVersion) || change.baseVersion !== 0 ||
            !['urgent','normal','bulk'].includes(change.priority) || !Number.isFinite(Date.parse(change.ts))) continue;
        if (await Change.exists({ id: change.id, patientId: patient.id, entity: 'note', recordId: change.recordId })) { acked.push(change.id); continue; }
        const note = await saveVisitNote(change, request.user, patient);
        if (!note) continue;
        await appendNoteChange(change, request.user, patient);
        acked.push(change.id);
        continue;
      }
      if (change.entity !== 'patient') continue;
      const patient = await Patient.findOne({ id: change.recordId });
      if (!mayManagePatient(request.user, patient)) continue;
      if (await Change.exists({ id: change.id, patientId: patient.id })) { acked.push(change.id); continue; }
      if (change.op !== 'set' || !['name','dob','village','phone','caregiverName','allergies','conditions'].includes(change.field)) continue;
      const fieldVersion = Number(patient.fieldVersions?.[change.field] || 0);
      const currentValue = patient.get(change.field);
      if (fieldVersion > Number(change.baseVersion || 0) && JSON.stringify(currentValue) !== JSON.stringify(change.value)) {
        let conflict = await Conflict.findOne({ recordId: change.recordId, field: change.field, status: 'open' });
        const candidate = { value: change.value, deviceId: change.deviceId, userId: request.user.id, ts: change.ts, changeId: change.id };
        if (!conflict) conflict = await Conflict.create({ id: randomUUID(), entity: 'patient', recordId: patient.id, patientId: patient.id, field: change.field, candidates: [{ value: currentValue, deviceId: 'server', userId: patient.createdBy, ts: patient.updatedAt.toISOString(), changeId: randomUUID() }, candidate] });
        else { conflict.candidates.push(candidate); await conflict.save(); }
        conflicts.push(conflict.id);
        continue;
      }
      if (['name', 'dob', 'village', 'phone', 'caregiverName', 'allergies', 'conditions'].includes(change.field)) patient.set(change.field, change.value);
      patient.fieldVersions = { ...(patient.fieldVersions || {}), [change.field]: fieldVersion + 1 };
      patient.version += 1;
      patient.updatedAt = new Date();
      await patient.save();
      const last = await Change.findOne({ patientId: patient.id }).sort({ cursor: -1 });
      const prevHash = last?.hash || GENESIS_HASH;
      const cursor = (last?.cursor || 0) + 1;
      const saved = { ...change, userId: request.user.id, prevHash };
      const hash = hashChange(saved, prevHash);
      await Change.create({ ...saved, hash, patientId: patient.id, cursor });
      acked.push(change.id);
    }
    response.json({ acked, conflicts, serverCursor: await Change.countDocuments({ patientId: { $in: await accessiblePatientIds(request.user) } }) });
  } catch (error) { next(error); }
});

syncRouter.get('/sync/pull', async (request, response, next) => {
  try {
    const since = Math.max(0, Number(request.query.since || 0));
    const ids = await accessiblePatientIds(request.user);
    const changes = await Change.find({ patientId: { $in: ids }, ...(request.user.role === 'doctor' ? { entity: { $ne: 'note' } } : {}) , cursor: { $gt: since } }).sort({ cursor: 1 }).limit(500).lean();
    response.json({ changes, serverCursor: await Change.countDocuments({ patientId: { $in: await accessiblePatientIds(request.user) } }) });
  } catch (error) { next(error); }
});
