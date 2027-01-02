/** @file server/src/routes/supervisor.js - Clinic lead and safety reviewer API routes. @owner A @author A (written with AI assistance) @explain Exposes supervisor-only summary counts, urgent flagged prescriptions, live hash-chain integrity checks, access logs, per-worker sync metrics, patient/tombstone oversight, and staff account create/disable controls. Never exposes password hashes. @dependsOn Patient, Prescription, Conflict, Change, AccessLog, DeletedPatient, User models, hashChain, passwords, accessLog @usedBy server/src/app.js @contract supervisor API in docs/CONTRACTS.md @status real */
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { Conflict } from '../models/Conflict.js';
import { Change } from '../models/Change.js';
import { AccessLog } from '../models/AccessLog.js';
import { DeletedPatient } from '../models/DeletedPatient.js';
import { User } from '../models/User.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';
import { GENESIS_HASH, hashChange } from '../services/hashChain.js';
import { hashPassword } from '../services/passwords.js';
import { recordAccessLog } from '../services/accessLog.js';

export const supervisorRouter = Router();
supervisorRouter.use('/supervisor', authenticate, requireRole('supervisor'));

const STAFF_ROLES = new Set(['worker', 'doctor', 'supervisor']);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function safeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    disabled: Boolean(user.disabled),
    createdAt: user.createdAt || null,
  };
}

function verifyChain(changes) {
  let previous = GENESIS_HASH;
  for (let index = 0; index < changes.length; index += 1) {
    const change = changes[index];
    const expected = hashChange(change, previous);
    if (change.prevHash !== previous || change.hash !== expected) {
      return { valid: false, checked: index, brokenAt: change.id };
    }
    previous = change.hash;
  }
  return { valid: true, checked: changes.length, brokenAt: null };
}

supervisorRouter.get('/supervisor/dashboard', async (_request, response, next) => {
  try {
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const [
      patients,
      prescriptions,
      urgentPrescriptions,
      openConflicts,
      latestChange,
      deletedPatients,
      staffUsers,
      recentLogs,
    ] = await Promise.all([
      Patient.countDocuments(),
      Prescription.countDocuments(),
      Prescription.countDocuments({
        $or: [{ 'safety.overallSeverity': 'severe' }, { 'safety.needsReview': true }],
      }),
      Conflict.countDocuments({ status: 'open' }),
      Change.findOne().sort({ cursor: -1 }).select('ts deviceId').lean(),
      DeletedPatient.countDocuments(),
      User.find({ role: { $in: [...STAFF_ROLES] } }).select('id disabled').lean(),
      AccessLog.countDocuments({ createdAt: { $gte: since24h } }),
    ]);
    const disabledStaff = staffUsers.filter((user) => user.disabled).length;
    const activeStaff = staffUsers.length - disabledStaff;
    return response.json({
      patients,
      prescriptions,
      urgentPrescriptions,
      openConflicts,
      deletedPatients,
      activeStaff,
      disabledStaff,
      accessEvents24h: recentLogs,
      lastSync: latestChange ? { time: latestChange.ts, deviceId: latestChange.deviceId } : null,
    });
  } catch (error) { return next(error); }
});

function summarizeSafetyFlag(safety) {
  if (!safety) return 'Flagged for clinical review.';
  const allergy = Array.isArray(safety.allergyHits) ? safety.allergyHits[0] : null;
  if (allergy?.allergen) return `Allergy match: ${allergy.allergen}`;
  const severeInt = Array.isArray(safety.interactions) ? safety.interactions.find((i) => i.severity === 'severe') : null;
  if (severeInt?.a && severeInt?.b) return `Severe interaction: ${severeInt.a} + ${severeInt.b}`;
  const dup = Array.isArray(safety.duplicates) ? safety.duplicates.find((d) => d.exceedsLimit) || safety.duplicates[0] : null;
  if (dup?.salt) {
    return dup.totalDailyMg && dup.limitMg
      ? `Repeated ingredient: ${dup.salt} (${dup.totalDailyMg} mg/day vs ${dup.limitMg} mg limit)`
      : `Repeated ingredient: ${dup.salt}`;
  }
  const spaceInt = Array.isArray(safety.interactions) ? safety.interactions[0] : null;
  if (spaceInt?.a && spaceInt?.b) {
    return spaceInt.spacingHours
      ? `Space doses apart (${spaceInt.spacingHours}h): ${spaceInt.a} + ${spaceInt.b}`
      : `Interaction: ${spaceInt.a} + ${spaceInt.b}`;
  }
  if (Array.isArray(safety.unresolved) && safety.unresolved.length > 0) {
    return `${safety.unresolved.length} unresolved medicine item(s) need review.`;
  }
  return 'Flagged for clinical review.';
}

supervisorRouter.get('/supervisor/urgent', async (_request, response, next) => {
  try {
    const [flagged, patients, users] = await Promise.all([
      Prescription.find({
        $or: [{ 'safety.overallSeverity': 'severe' }, { 'safety.needsReview': true }],
      }).sort({ createdAt: -1 }).lean(),
      Patient.find().select('id name village createdBy').lean(),
      User.find().select('id name email').lean(),
    ]);
    const patientMap = new Map(patients.map((item) => [item.id, item]));
    const userMap = new Map(users.map((item) => [item.id, item]));
    const items = flagged.map((rx) => {
      const patient = patientMap.get(rx.patientId);
      const creator = userMap.get(rx.createdBy || patient?.createdBy);
      const warningCount = (rx.safety?.allergyHits?.length || 0)
        + (rx.safety?.duplicates?.length || 0)
        + (rx.safety?.interactions?.length || 0);
      return {
        id: rx.id,
        patientId: rx.patientId,
        patientName: patient?.name || 'Unknown patient',
        village: patient?.village || '',
        createdByName: creator?.name || '',
        severity: rx.safety?.overallSeverity || (rx.safety?.needsReview ? 'review' : 'unknown'),
        needsReview: Boolean(rx.safety?.needsReview),
        warningCount,
        summary: summarizeSafetyFlag(rx.safety),
        brands: (rx.items || []).map((item) => item.brandName || item.rawText).filter(Boolean),
        createdAt: rx.createdAt,
      };
    });
    return response.json({ urgent: items });
  } catch (error) { return next(error); }
});

supervisorRouter.get('/supervisor/audit-overview', async (request, response, next) => {
  try {
    const [patients, allChanges] = await Promise.all([
      Patient.find().select('id name village updatedAt').sort({ name: 1 }).lean(),
      Change.find().sort({ cursor: 1 }).lean(),
    ]);
    const grouped = new Map();
    for (const change of allChanges) {
      if (!change.patientId) continue;
      if (!grouped.has(change.patientId)) grouped.set(change.patientId, []);
      grouped.get(change.patientId).push(change);
    }
    const results = patients.map((patient) => {
      const changes = grouped.get(patient.id) || [];
      const verification = verifyChain(changes);
      const last = changes[changes.length - 1];
      return {
        patientId: patient.id,
        patientName: patient.name,
        village: patient.village || '',
        changeCount: changes.length,
        lastChangedAt: last?.ts || patient.updatedAt || null,
        valid: verification.valid,
        checked: verification.checked,
        brokenAt: verification.brokenAt,
      };
    });
    const brokenCount = results.filter((row) => !row.valid).length;
    await recordAccessLog({
      actor: request.user,
      patientId: null,
      action: 'audit_verify_all',
      targetId: null,
      detail: `Checked ${results.length} patient timelines (${brokenCount} mismatch)`,
    });
    return response.json({ timelines: results, brokenCount });
  } catch (error) { return next(error); }
});

supervisorRouter.get('/supervisor/access-logs', async (request, response, next) => {
  try {
    const rawLimit = Number(request.query.limit || 50);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 150) : 50;
    const action = String(request.query.action || '').trim();
    const query = action ? { action } : {};
    const [logs, users, patients] = await Promise.all([
      AccessLog.find(query).sort({ createdAt: -1 }).limit(limit).lean(),
      User.find().select('id name email role').lean(),
      Patient.find().select('id name').lean(),
    ]);
    const userMap = new Map(users.map((item) => [item.id, item]));
    const patientMap = new Map(patients.map((item) => [item.id, item]));
    return response.json({
      logs: logs.map((entry) => {
        const actor = entry.actorId ? userMap.get(entry.actorId) : null;
        const patient = entry.patientId ? patientMap.get(entry.patientId) : null;
        return {
          id: entry.id,
          actorName: actor?.name || entry.actorRole || 'system',
          actorEmail: actor?.email || '',
          actorRole: entry.actorRole,
          patientId: entry.patientId,
          patientName: patient?.name || (entry.patientId ? 'Removed / archived' : ''),
          action: entry.action,
          detail: entry.detail || '',
          createdAt: entry.createdAt,
        };
      }),
    });
  } catch (error) { return next(error); }
});

supervisorRouter.get('/supervisor/workers', async (_request, response, next) => {
  try {
    const [workers, patients, prescriptions, conflicts, changes] = await Promise.all([
      User.find({ role: 'worker' }).sort({ name: 1 }).lean(),
      Patient.find().select('id createdBy').lean(),
      Prescription.find().select('id patientId createdBy').lean(),
      Conflict.find({ status: 'open' }).select('id patientId').lean(),
      Change.find().sort({ cursor: -1 }).select('userId ts deviceId').lean(),
    ]);
    const patientOwner = new Map(patients.map((p) => [p.id, p.createdBy]));
    const rows = workers.map((worker) => {
      const workerPatients = patients.filter((p) => p.createdBy === worker.id);
      const patientIds = new Set(workerPatients.map((p) => p.id));
      const rxCount = prescriptions.filter((rx) => rx.createdBy === worker.id || patientIds.has(rx.patientId)).length;
      const openConflicts = conflicts.filter((c) => patientIds.has(c.patientId) || patientOwner.get(c.patientId) === worker.id).length;
      const latest = changes.find((ch) => ch.userId === worker.id);
      return {
        id: worker.id,
        name: worker.name,
        email: worker.email,
        disabled: Boolean(worker.disabled),
        patientsCount: workerPatients.length,
        prescriptionsCount: rxCount,
        openConflicts,
        lastSyncAt: latest?.ts || null,
        lastDeviceId: latest?.deviceId || null,
      };
    });
    return response.json({ workers: rows });
  } catch (error) { return next(error); }
});

supervisorRouter.get('/supervisor/patients-manager', async (_request, response, next) => {
  try {
    const [patients, prescriptions, conflicts, tombstones, users] = await Promise.all([
      Patient.find().sort({ createdAt: -1 }).lean(),
      Prescription.find().select('id patientId').lean(),
      Conflict.find({ status: 'open' }).select('id patientId').lean(),
      DeletedPatient.find().sort({ deletedAt: -1 }).lean(),
      User.find().select('id name email').lean(),
    ]);
    const userMap = new Map(users.map((item) => [item.id, item]));
    return response.json({
      patients: patients.map((patient) => ({
        id: patient.id,
        name: patient.name,
        village: patient.village || '',
        allergies: patient.allergies || [],
        createdByName: userMap.get(patient.createdBy)?.name || '',
        prescriptionCount: prescriptions.filter((rx) => rx.patientId === patient.id).length,
        openConflicts: conflicts.filter((c) => c.patientId === patient.id).length,
        updatedAt: patient.updatedAt || patient.createdAt,
      })),
      tombstones: tombstones.map((tomb) => ({
        id: tomb.id,
        createdByName: userMap.get(tomb.createdBy)?.name || '',
        deletedByName: userMap.get(tomb.deletedBy)?.name || '',
        deletedAt: tomb.deletedAt,
      })),
    });
  } catch (error) { return next(error); }
});

supervisorRouter.get('/supervisor/staff', async (_request, response, next) => {
  try {
    const staff = await User.find({ role: { $in: [...STAFF_ROLES] } }).sort({ role: 1, name: 1 }).lean();
    return response.json({ staff: staff.map(safeUser) });
  } catch (error) { return next(error); }
});

supervisorRouter.post('/supervisor/staff', async (request, response, next) => {
  try {
    const name = String(request.body?.name || '').trim();
    const email = String(request.body?.email || '').trim().toLowerCase();
    const role = String(request.body?.role || '').trim();
    const password = String(request.body?.password || '');
    if (!name || name.length > 100) {
      return response.status(400).json({ error: { code: 'INVALID_NAME', message: 'Enter a valid staff name (1–100 characters).' } });
    }
    if (!EMAIL_RE.test(email)) {
      return response.status(400).json({ error: { code: 'INVALID_EMAIL', message: 'Enter a valid email address.' } });
    }
    if (!STAFF_ROLES.has(role)) {
      return response.status(400).json({ error: { code: 'INVALID_ROLE', message: 'Role must be worker, doctor, or supervisor.' } });
    }
    if (password.length < 8) {
      return response.status(400).json({ error: { code: 'WEAK_PASSWORD', message: 'Temporary password must be at least 8 characters.' } });
    }
    if (await User.exists({ email })) {
      return response.status(409).json({ error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' } });
    }
    const created = await User.create({
      id: randomUUID(),
      name,
      email,
      role,
      passwordHash: await hashPassword(password, 10),
      disabled: false,
    });
    await recordAccessLog({
      actor: request.user,
      patientId: null,
      action: 'staff_created',
      targetId: created.id,
      detail: `${role}: ${email}`,
    });
    return response.status(201).json({ user: safeUser(created.toObject ? created.toObject() : created) });
  } catch (error) { return next(error); }
});

supervisorRouter.patch('/supervisor/staff/:id', async (request, response, next) => {
  try {
    const targetId = String(request.params.id || '').trim();
    if (typeof request.body?.disabled !== 'boolean') {
      return response.status(400).json({ error: { code: 'INVALID_STATUS', message: 'Specify disabled as true or false.' } });
    }
    if (targetId === request.user.id && request.body.disabled === true) {
      return response.status(400).json({ error: { code: 'CANNOT_DISABLE_SELF', message: 'You cannot disable your own supervisor account.' } });
    }
    const target = await User.findOne({ id: targetId, role: { $in: [...STAFF_ROLES] } });
    if (!target) {
      return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Staff account not found.' } });
    }
    target.disabled = request.body.disabled;
    await target.save();
    await recordAccessLog({
      actor: request.user,
      patientId: null,
      action: request.body.disabled ? 'staff_disabled' : 'staff_enabled',
      targetId: target.id,
      detail: `${target.role}: ${target.email}`,
    });
    return response.json({ user: safeUser(target.toObject ? target.toObject() : target) });
  } catch (error) { return next(error); }
});
