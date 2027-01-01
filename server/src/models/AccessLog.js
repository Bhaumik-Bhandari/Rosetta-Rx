/** @file server/src/models/AccessLog.js - Stores scrubbed privacy and access audit entries. @owner A @author A (written with AI assistance) @explain Records who accessed or changed patient records, consents, caregiver grants, or account deletion without storing passwords, tokens, or prescription text. @dependsOn mongoose, memoryModel @usedBy accessLog service and privacy/family/patient/audit routes @contract Agent Guide F15 @status real */
import mongoose from 'mongoose';
import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';

const accessLogSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  actorId: { type: String, default: null, index: true },
  actorRole: { type: String, required: true },
  patientId: { type: String, default: null, index: true },
  action: { type: String, required: true },
  targetId: { type: String, default: null },
  detail: { type: String, default: '' },
  createdAt: { type: String, required: true },
}, { versionKey: false });

export const AccessLog = usingMemoryDb
  ? createMemoryModel('AccessLog', { uniqueIndexes: [['id']] })
  : (mongoose.models.AccessLog || mongoose.model('AccessLog', accessLogSchema));
