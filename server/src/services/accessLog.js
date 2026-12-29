/** @file server/src/services/accessLog.js - Records scrubbed access and privacy events. @owner A @author A (written with AI assistance) @explain Centralizes best-effort access log writes without throwing on non-critical audit errors or storing private clinical content. @dependsOn AccessLog model @usedBy auth, patients, audit, family, privacy routes @contract Agent Guide F15 @status real */
import { randomUUID } from 'node:crypto';
import { AccessLog } from '../models/AccessLog.js';

export async function recordAccessLog({ actor, action, patientId = null, targetId = null, detail = '' }) {
  try {
    await AccessLog.create({
      id: randomUUID(),
      actorId: actor?.id || null,
      actorRole: actor?.role || 'system',
      patientId,
      action,
      targetId,
      detail: String(detail).slice(0, 160),
      createdAt: new Date().toISOString(),
    });
  } catch {
    // Non-blocking audit write; primary security checks remain enforced by routes.
  }
}
